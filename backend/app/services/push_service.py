"""Push Notification Service - Send push notifications via Expo"""

import logging
import httpx
from typing import Optional, List, Dict, Any
from datetime import datetime
import os

logger = logging.getLogger(__name__)


class ExpoNotificationService:
    """Service for sending push notifications through Expo Push Notification API"""
    
    # Expo Push Notification API endpoint
    EXPO_API_URL = "https://exp.host/--/api/v2/push/send"
    
    # Access token from environment (optional, for reliability tracking)
    EXPO_ACCESS_TOKEN: Optional[str] = os.getenv("EXPO_ACCESS_TOKEN", None)
    
    @staticmethod
    def validate_push_token(token: str) -> bool:
        """
        Validate that a token is a valid Expo push token
        Valid format: ExponentPushToken[xxx...xxx]
        """
        if not token:
            return False
        
        if token.startswith("ExponentPushToken[") and token.endswith("]"):
            return True
        
        # Also accept simple tokens for testing
        if len(token) >= 10:
            return True
        
        return False
    
    @staticmethod
    async def send_notification(
        push_token: str,
        title: str,
        body: str,
        data: Optional[Dict[str, Any]] = None,
        sound: str = "default",
        badge: Optional[int] = None,
        priority: str = "default"
    ) -> Dict[str, Any]:
        """
        Send a single push notification
        
        Args:
            push_token: Expo push token
            title: Notification title
            body: Notification body
            data: Additional data to send with notification
            sound: Sound to play ("default" or custom URI)
            badge: Badge count
            priority: Priority level ("default", "high")
        
        Returns:
            Response from Expo API with status and ticket ID
        """
        
        if not ExpoNotificationService.validate_push_token(push_token):
            logger.error(f"❌ Invalid push token format: {push_token}")
            return {
                "ok": False,
                "error": "Invalid push token format",
                "ticket": None
            }
        
        # Build notification payload
        notification_payload = {
            "to": push_token,
            "sound": sound,
            "title": title,
            "body": body,
            "data": data or {},
            "priority": priority,
        }
        
        if badge is not None:
            notification_payload["badge"] = badge
        
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                headers = {}
                if ExpoNotificationService.EXPO_ACCESS_TOKEN:
                    headers["Authorization"] = f"Bearer {ExpoNotificationService.EXPO_ACCESS_TOKEN}"
                
                response = await client.post(
                    ExpoNotificationService.EXPO_API_URL,
                    json=notification_payload,
                    headers=headers
                )
                
                result = response.json()
                
                if response.status_code == 200 and result.get("data"):
                    ticket_id = result["data"].get("id")
                    logger.info(f"✅ Push notification queued: ticket_id={ticket_id}, token={push_token[:30]}...")
                    return {
                        "ok": True,
                        "ticket": ticket_id,
                        "sent_at": datetime.utcnow().isoformat()
                    }
                else:
                    error_msg = result.get("errors", [{}])[0].get("message", "Unknown error") if "errors" in result else "Unknown error"
                    logger.error(f"❌ Expo API error: {error_msg}")
                    return {
                        "ok": False,
                        "error": error_msg,
                        "ticket": None
                    }
        
        except httpx.TimeoutException:
            logger.error(f"❌ Timeout sending push notification to {push_token}")
            return {
                "ok": False,
                "error": "Request timeout",
                "ticket": None
            }
        
        except Exception as e:
            logger.error(f"❌ Error sending push notification: {str(e)}", exc_info=True)
            return {
                "ok": False,
                "error": str(e),
                "ticket": None
            }
    
    @staticmethod
    async def send_batch_notifications(
        tokens: List[str],
        title: str,
        body: str,
        data: Optional[Dict[str, Any]] = None,
        sound: str = "default",
        priority: str = "default"
    ) -> Dict[str, Any]:
        """
        Send notifications to multiple devices
        
        Args:
            tokens: List of Expo push tokens
            title: Notification title
            body: Notification body
            data: Additional data
            sound: Sound to play
            priority: Priority level
        
        Returns:
            Summary of send results
        """
        
        valid_tokens = [token for token in tokens if ExpoNotificationService.validate_push_token(token)]
        
        if not valid_tokens:
            logger.warning(f"⚠️ No valid tokens in batch: {tokens}")
            return {
                "total": len(tokens),
                "sent": 0,
                "failed": len(tokens),
                "results": []
            }
        
        # Build batch payload array
        batch_payload = []
        for token in valid_tokens:
            batch_payload.append({
                "to": token,
                "sound": sound,
                "title": title,
                "body": body,
                "data": data or {},
                "priority": priority,
            })
        
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                headers = {}
                if ExpoNotificationService.EXPO_ACCESS_TOKEN:
                    headers["Authorization"] = f"Bearer {ExpoNotificationService.EXPO_ACCESS_TOKEN}"
                
                response = await client.post(
                    ExpoNotificationService.EXPO_API_URL,
                    json=batch_payload,
                    headers=headers
                )
                
                results = response.json()
                
                if response.status_code == 200 and isinstance(results, list):
                    successful = sum(1 for r in results if r.get("ok"))
                    failed = len(results) - successful
                    
                    logger.info(f"✅ Batch notifications sent: {successful} success, {failed} failed")
                    
                    return {
                        "total": len(tokens),
                        "sent": successful,
                        "failed": failed,
                        "results": results
                    }
                else:
                    logger.error(f"❌ Batch send error: {results}")
                    return {
                        "total": len(tokens),
                        "sent": 0,
                        "failed": len(tokens),
                        "error": str(results)
                    }
        
        except Exception as e:
            logger.error(f"❌ Error in batch send: {str(e)}", exc_info=True)
            return {
                "total": len(tokens),
                "sent": 0,
                "failed": len(tokens),
                "error": str(e)
            }


class PushNotificationService:
    """High-level service for managing push notifications integration"""
    
    def __init__(self, db):
        """Initialize with database session"""
        self.db = db
        self.expo = ExpoNotificationService()
    
    async def send_to_user_devices(
        self,
        user_id: str,
        title: str,
        body: str,
        data: Optional[Dict[str, Any]] = None,
        sound: str = "default"
    ) -> Dict[str, Any]:
        """
        Send notification to all active devices of a user
        
        This will:
        1. Fetch all active devices for the user
        2. Send notifications to each device
        3. Update last_notification_sent_at for each device
        4. Return send results
        """
        
        from ..repositories.device_repo import DeviceRepository
        
        device_repo = DeviceRepository(self.db)
        devices = device_repo.get_by_user(user_id, active_only=True)
        
        if not devices:
            logger.warning(f"⚠️ No active devices found for user {user_id}")
            return {
                "user_id": user_id,
                "sent": 0,
                "failed": 0,
                "error": "No active devices"
            }
        
        tokens = [d.push_token for d in devices]
        logger.info(f"📱 Sending notification to {len(tokens)} devices for user {user_id}")
        
        # Send to all devices
        result = await self.expo.send_batch_notifications(
            tokens=tokens,
            title=title,
            body=body,
            data=data,
            sound=sound
        )
        
        # Update last_notification_sent_at for all devices
        for device in devices:
            device_repo.update_last_notification_sent(device.id)
        
        result["user_id"] = user_id
        return result
    
    async def send_to_device(
        self,
        push_token: str,
        title: str,
        body: str,
        data: Optional[Dict[str, Any]] = None,
        sound: str = "default"
    ) -> Dict[str, Any]:
        """Send notification to a single device"""
        
        return await self.expo.send_notification(
            push_token=push_token,
            title=title,
            body=body,
            data=data,
            sound=sound
        )
