"""Contributions Endpoints - API routes for facture participation requests"""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ....core.dependencies import get_db, get_current_user, require_permission
from ....models.user import User
from ....schemas.contribution import (
    ContributionRequestCreate,
    ContributionRequestResponse,
    ContributionRequestUpdate,
    FactureWithContributionsResponse,
)
from ....services.contribution_service import ContributionService
from ....utils.permissions import Permission

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/contributions", tags=["contributions"])


def _user_org_id(current_user: User) -> Optional[str]:
    return getattr(current_user, "association_id", None) or getattr(current_user, "organization_id", None)


@router.post("/", response_model=ContributionRequestResponse, status_code=status.HTTP_201_CREATED)
async def create_contribution(
    contribution_request: ContributionRequestCreate,
    current_user: User = Depends(require_permission(Permission.CREATE_CONTRIBUTION)),
    db: Session = Depends(get_db),
):
    """Create a new contribution request for a facture."""
    service = ContributionService(db)
    try:
        return service.create_contribution_request(
            contribution_request.facture_id,
            current_user.id,
            contribution_request,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/me", response_model=list[ContributionRequestResponse])
async def get_my_contributions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get the logged-in user's own contributions."""
    service = ContributionService(db)
    return service.get_my_contributions(current_user.id)


@router.get("/organization/received", response_model=list[ContributionRequestResponse])
async def get_organization_contributions(
    current_user: User = Depends(require_permission(Permission.RESPOND_CONTRIBUTION)),
    db: Session = Depends(get_db),
):
    """Get all contribution requests received by the current association."""
    organization_id = _user_org_id(current_user)
    if not organization_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Association ownership is not configured for this account",
        )

    service = ContributionService(db)
    return service.get_contributions_for_organization(organization_id)


@router.get("/facture/{facture_id}/detail", response_model=FactureWithContributionsResponse)
async def get_facture_with_contributions(
    facture_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get facture details with all contribution requests and summary."""
    service = ContributionService(db)
    facture = service.get_facture_with_contributions(facture_id)
    if not facture:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Facture not found")
    return facture


@router.get("/facture/{facture_id}/summary", response_model=dict)
async def get_contribution_summary(
    facture_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get contribution summary for a facture."""
    service = ContributionService(db)
    summary = service.calculate_contribution_summary(facture_id)
    if not summary:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Facture not found")
    return summary


@router.get("/facture/{facture_id}", response_model=list[ContributionRequestResponse])
async def get_facture_contributions(
    facture_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get all contribution requests for a facture."""
    service = ContributionService(db)
    return service.get_contributions_for_facture(facture_id)


@router.get("/contributor/{contributor_id}", response_model=list[ContributionRequestResponse])
async def get_contributor_contributions(
    contributor_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get all contribution requests made by a user."""
    is_self = current_user.id == contributor_id
    is_admin = getattr(current_user.role, "value", current_user.role) == "admin"
    if not is_self and not is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    service = ContributionService(db)
    return service.get_contributions_by_contributor(contributor_id)


@router.get("/{contribution_id}", response_model=ContributionRequestResponse)
async def get_contribution(
    contribution_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get contribution request details."""
    service = ContributionService(db)
    contribution = service.get_contribution_request(contribution_id)
    if not contribution:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contribution not found")

    current_role = getattr(current_user.role, "value", current_user.role)
    if current_user.id != contribution.contributor_id and current_role != "admin":
        user_org_id = _user_org_id(current_user)
        if not user_org_id or user_org_id != contribution.owner_organization_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    return contribution


@router.post("/{contribution_id}/respond", response_model=ContributionRequestResponse)
async def respond_to_contribution(
    contribution_id: str,
    response: ContributionRequestUpdate,
    current_user: User = Depends(require_permission(Permission.RESPOND_CONTRIBUTION)),
    db: Session = Depends(get_db),
):
    """Organization responds to a contribution request."""
    service = ContributionService(db)
    contribution = service.get_contribution_request(contribution_id)
    if not contribution:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contribution not found")

    user_org_id = _user_org_id(current_user)
    if getattr(current_user.role, "value", current_user.role) != "admin" and user_org_id != contribution.owner_organization_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only respond to contributions for your organization",
        )

    try:
        result = service.respond_to_contribution(contribution_id, response, current_user)
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc

    if not result:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contribution not found")

    logger.info(f"User {current_user.id} responded to contribution {contribution_id} with status {response.status}")
    return result


@router.delete("/{contribution_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_contribution(
    contribution_id: str,
    current_user: User = Depends(require_permission(Permission.DELETE_CONTRIBUTION)),
    db: Session = Depends(get_db),
):
    """Delete a contribution request."""
    service = ContributionService(db)
    contribution = service.get_contribution_request(contribution_id)
    if not contribution:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contribution not found")

    is_self = current_user.id == contribution.contributor_id
    is_owner = _user_org_id(current_user) == contribution.owner_organization_id
    is_admin = getattr(current_user.role, "value", current_user.role) == "admin"
    if not (is_self or is_owner or is_admin):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own contributions or contributions to your organization",
        )

    from ....repositories.contribution_repo import ContributionRepository

    repo = ContributionRepository(db)
    repo.delete(contribution_id)
    logger.info(f"User {current_user.id} deleted contribution {contribution_id}")
