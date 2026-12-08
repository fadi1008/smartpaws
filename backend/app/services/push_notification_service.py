"""Push Notification Service - Send notifications via Expo Push Notifications API"""

import logging
import requests
from typing import Optional, List, Dict, Any
from datetime import datetime
from ..repositories.device_repo import DeviceRepository
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

# Expo Push Notifications API endpoint
EXPO_PUSH_API_URL = "https://exp.host/--/api/v2/push/send"


class PushNotificationService:
    """
    Service to send push notifications via Expo Push Notification Service.
    
    Reference: https://docs.expo.dev/push-notifications/sending-notifications/
    
    Flow:
    1. Mobile app gets Expo push token during app initialization
    2. App sends token to backend via /devices/register endpoint
    3. Backend stores token in Device table
    4. When event occurs, backend sends push notification to all user's devices
    """
    
    def __init__(self, db: Session):
        """Initialize with database session"""
        self.db = db
        self.device_repo = DeviceRepository(db)
    
    def send_to_user(
        self,
        user_id: str,
        title: str,
        body: str,
        data: Optional[Dict[str, Any]] = None,
        badge: Optional[int] = None
    ) -> Dict[str, Any]:
        """
        Send a push notification to all devices of a user
        
        Args:
            user_id: User ID to send notification to
            title: Notification title (max 68 chars for iOS)
            body: Notification body/message
            data: Extra data to send (will be available in notification)
            badge: Badge count for iOS
        
        Returns:
            Dictionary with send results and status
        """
        try:
            # Get all active devices for user
            devices = self.device_repo.get_by_user(user_id, active_only=True)
            
            if not devices:
                logger.info(f"📱 No active devices for user {user_id}")
                return {
                    "success": False,
                    "message": "No active devices registered",
                    "sent_count": 0
                }
            
            # Send to each device
            push_tokens = [device.push_token for device in devices]
            results = self._send_push_notifications(
                tokens=push_tokens,
                title=title,
                body=body,
                data=data,
                badge=badge,
                user_id=user_id
            )
            
            # Update last_notification_sent_at for all devices
            for device in devices:
                self.device_repo.update_last_notification_sent(device.id)
            
            return {
                "success": results["success_count"] > 0,
                "sent_count": results["success_count"],
                "failed_count": results["failure_count"],
                "errors": results.get("errors", []),
                "message": f"Sent to {results['success_count']} device(s)"
            }
        
        except Exception as e:
            logger.error(f"❌ Error sending push notification to user {user_id}: {str(e)}", exc_info=True)
            return {
                "success": False,
                "message": f"Failed to send notifications: {str(e)}",
                "sent_count": 0
            }
    
    def send_to_devices(
        self,
        push_tokens: List[str],
        title: str,
        body: str,
        data: Optional[Dict[str, Any]] = None,
        badge: Optional[int] = None
    ) -> Dict[str, Any]:
        """
        Send push notification to specific push tokens
        
        Args:
            push_tokens: List of Expo push tokens
            title: Notification title
            body: Notification body
            data: Extra data
            badge: Badge count
        
        Returns:
            Send results
        """
        if not push_tokens:
            return {"success": False, "message": "No tokens provided", "sent_count": 0}
        
        try:
            results = self._send_push_notifications(
                tokens=push_tokens,
                title=title,
                body=body,
                data=data,
                badge=badge
            )
            
            return {
                "success": results["success_count"] > 0,
                "sent_count": results["success_count"],
                "failed_count": results["failure_count"],
                "errors": results.get("errors", []),
                "message": f"Sent to {results['success_count']} device(s)"
            }
        
        except Exception as e:
            logger.error(f"❌ Error sending push notifications: {str(e)}", exc_info=True)
            return {
                "success": False,
                "message": f"Failed to send notifications: {str(e)}",
                "sent_count": 0
            }
    
    def _send_push_notifications(
        self,
        tokens: List[str],
        title: str,
        body: str,
        data: Optional[Dict[str, Any]] = None,
        badge: Optional[int] = None,
        user_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Internal method to send notifications via Expo API
        
        Reference: https://docs.expo.dev/push-notifications/sending-notifications/
        """
        try:
            # Validate tokens
            valid_tokens = [token for token in tokens if token and self._is_valid_expo_token(token)]
            invalid_count = len(tokens) - len(valid_tokens)
            
            if invalid_count > 0:
                logger.warning(f"⚠️ Skipping {invalid_count} invalid tokens")
            
            if not valid_tokens:
                return {
                    "success_count": 0,
                    "failure_count": len(tokens),
                    "errors": ["No valid tokens provided"]
                }
            
            # Prepare notification payload
            messages = []
            for token in valid_tokens:
                message = {
                    "to": token,
                    "sound": "default",
                    "title": title,
                    "body": body,
                }
                
                # Add optional fields
                if badge is not None:
                    message["badge"] = badge
                
                if data:
                    message["data"] = data
                
                messages.append(message)
            
            # Send to Expo API
            logger.info(f"📤 Sending push notifications to {len(valid_tokens)} device(s)...")
            
            try:
                response = requests.post(
                    EXPO_PUSH_API_URL,
                    json=messages,
                    headers={"Accept": "application/json"},
                    timeout=30
                )
                
                if response.status_code != 200:
                    logger.error(f"❌ Expo API error: {response.status_code} - {response.text}")
                    return {
                        "success_count": 0,
                        "failure_count": len(valid_tokens),
                        "errors": [f"Expo API returned {response.status_code}"]
                    }
                
                result = response.json()
                
                # Parse Expo response
                success_count = 0
                failure_count = 0
                errors = []
                
                if isinstance(result, list):
                    # Batch response
                    for i, receipt in enumerate(result):
                        if receipt.get("status") == "ok":
                            success_count += 1
                            logger.info(f"✅ Push sent (ticket: {receipt.get('id')})")
                        else:
                            failure_count += 1
                            error_msg = receipt.get("message", "Unknown error")
                            errors.append(error_msg)
                            logger.warning(f"⚠️ Push failed for token {valid_tokens[i][:30]}...: {error_msg}")
                else:
                    # Single response (shouldn't happen but handle it)
                    if result.get("status") == "ok":
                        success_count = 1
                    else:
                        failure_count = 1
                        errors.append(result.get("message", "Unknown error"))
                
                logger.info(f"✅ Expo push result: {success_count} success, {failure_count} failed")
                
                return {
                    "success_count": success_count,
                    "failure_count": failure_count,
                    "errors": errors
                }
            
            except requests.exceptions.Timeout:
                logger.error("❌ Expo API timeout (30s)")
                return {
                    "success_count": 0,
                    "failure_count": len(valid_tokens),
                    "errors": ["Expo API timeout"]
                }
            except requests.exceptions.RequestException as e:
                logger.error(f"❌ Expo API request error: {str(e)}")
                return {
                    "success_count": 0,
                    "failure_count": len(valid_tokens),
                    "errors": [f"Request error: {str(e)}"]
                }
        
        except Exception as e:
            logger.error(f"❌ Unexpected error in _send_push_notifications: {str(e)}", exc_info=True)
            return {
                "success_count": 0,
                "failure_count": len(tokens),
                "errors": [str(e)]
            }
    
    @staticmethod
    def _is_valid_expo_token(token: str) -> bool:
        """
        Validate Expo push token format
        
        Valid format: ExponentPushToken[XXXXXXX...] (minimum 30 chars)
        """
        return (
            isinstance(token, str) and
            token.startswith("ExponentPushToken[") and
            token.endswith("]") and
            len(token) > 30
        )
    
    def deactivate_invalid_tokens(self, invalid_tokens: List[str]) -> None:
        """
        Deactivate devices with invalid tokens (called when API returns error)
        """
        try:
            for token in invalid_tokens:
                device = self.device_repo.get_by_token(token)
                if device:
                    logger.info(f"🔴 Deactivating device with invalid token: {token[:30]}...")
                    self.device_repo.deactivate(device.id)
        except Exception as e:
            logger.error(f"❌ Error deactivating invalid tokens: {str(e)}")
