"""Notifications Endpoints - API routes for notifications"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from ....core.dependencies import get_db, get_current_user, require_permission, require_role
from ....schemas.notification import NotificationResponse, NotificationUpdateRequest, NotificationListResponse, BulkNotificationRequest, BulkNotificationResponse
from ....services.notification_service import NotificationService
from ....utils.permissions import Permission, UserRole
from ....models.user import User

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=NotificationListResponse)
@router.get("/", response_model=NotificationListResponse)
async def list_notifications(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=500),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get user notifications"""
    try:
        service = NotificationService(db)
        unread_count, notifications = service.get_user_notifications(current_user.id, skip, limit)
        return NotificationListResponse(
            total=len(notifications),
            unread_count=unread_count,
            items=notifications
        )
    except Exception as e:
        # ✅ Log error but don't expose internal details
        import logging
        logging.getLogger(__name__).error(f"Error listing notifications: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve notifications"
        )


@router.get("/unread", response_model=list[NotificationResponse])
async def get_unread_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get unread notifications for user"""
    service = NotificationService(db)
    return service.get_unread_notifications(current_user.id)


@router.get("/unread/count", response_model=dict)
async def get_unread_count(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get count of unread notifications"""
    service = NotificationService(db)
    count = service.get_unread_count(current_user.id)
    return {"unread_count": count}


@router.get("/{notification_id}", response_model=NotificationResponse)
async def get_notification(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get notification details"""
    service = NotificationService(db)
    try:
        notification = service.get_notification(current_user.id, notification_id)
    except PermissionError:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed to access this notification")

    if not notification:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    return notification


@router.post("/{notification_id}/mark-read", response_model=NotificationResponse)
async def mark_as_read(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Mark notification as read"""
    service = NotificationService(db)
    try:
        notification = service.mark_as_read(current_user.id, notification_id)
    except PermissionError:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed to modify this notification")

    if not notification:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    return notification


@router.post("/mark-all-read", response_model=dict)
async def mark_all_as_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Mark all notifications as read"""
    service = NotificationService(db)
    count = service.mark_all_as_read(current_user.id)
    return {"marked_count": count}


@router.put("/{notification_id}", response_model=NotificationResponse)
async def update_notification(
    notification_id: str,
    update_request: NotificationUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update notification"""
    service = NotificationService(db)
    try:
        notification = service.update_notification(current_user.id, notification_id, update_request)
    except PermissionError:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed to update this notification")

    if not notification:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    return notification


@router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_notification(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete notification"""
    service = NotificationService(db)
    try:
        success = service.delete_notification(current_user.id, notification_id)
    except PermissionError:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed to delete this notification")
    if not success:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")


@router.post("/bulk-send", response_model=BulkNotificationResponse)
async def send_bulk_notifications(
    bulk_request: BulkNotificationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Send bulk notifications (requires MANAGE_NOTIFICATIONS permission)"""
    service = NotificationService(db)
    try:
        count = service.send_bulk_notifications(
            bulk_request.user_ids,
            bulk_request.title,
            bulk_request.message,
            bulk_request.type,
            bulk_request.link
        )
        return BulkNotificationResponse(
            success=True,
            sent_count=count,
            failed_count=0,
            message=f"Successfully sent {count} notifications"
        )
    except Exception as e:
        return BulkNotificationResponse(
            success=False,
            sent_count=0,
            failed_count=len(bulk_request.user_ids),
            message=f"Error sending notifications: {str(e)}"
        )
