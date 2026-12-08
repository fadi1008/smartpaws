"""Contribution Service - Business logic for facture participation requests."""

import logging
from decimal import Decimal
from datetime import datetime
from typing import List, Optional

from sqlalchemy.orm import Session

from app.models.association import Association
from app.models.contribution import Contribution
from app.models.facture import Facture
from app.models.user import User, UserRole
from app.repositories.contribution_repo import ContributionRepository
from app.repositories.facture_repo import FactureRepository
from app.repositories.user_repo import UserRepository
from app.schemas.contribution import (
    ContributionNotification,
    ContributorProfile,
    ContributionRequestCreate,
    ContributionRequestResponse,
    ContributionRequestUpdate,
    FactureWithContributionsResponse,
)

logger = logging.getLogger(__name__)

ACTIVE_CONTRIBUTION_STATUSES = {"En attente", "Acceptée"}


class ContributionService:
    def __init__(self, db: Session):
        self.db = db
        self.contribution_repo = ContributionRepository(db)
        self.facture_repo = FactureRepository(db)
        self.user_repo = UserRepository(db)

    def _facture_total(self, facture: Facture) -> Decimal:
        total_amount = facture.total_amount
        if total_amount is None:
            total_amount = facture.amount + (facture.amount * Decimal(str(facture.tva_rate)) / Decimal("100"))
        return Decimal(str(total_amount))

    def _remaining_amount(self, facture_id: str, facture: Optional[Facture] = None) -> Decimal:
        facture = facture or self.facture_repo.get_by_id(facture_id)
        if not facture:
            return Decimal("0")

        totals = self.contribution_repo.get_facture_contribution_totals(facture_id)
        accepted = Decimal(str(totals.get("accepted", Decimal("0"))))
        pending = Decimal(str(totals.get("pending", Decimal("0"))))
        remaining = self._facture_total(facture) - accepted - pending
        return remaining if remaining > 0 else Decimal("0")

    def _normalize_user_role(self, user: User) -> str:
        return user.role if isinstance(user.role, str) else getattr(user.role, "value", str(user.role))

    def _is_admin(self, user: User) -> bool:
        return self._normalize_user_role(user) == UserRole.ADMIN.value

    def _is_association_owner(self, user: User, organization_id: str) -> bool:
        if self._is_admin(user):
            return True
        user_org_id = getattr(user, "association_id", None) or getattr(user, "organization_id", None)
        if user_org_id and str(user_org_id) == str(organization_id):
            return True

        # Fallback: if the account email matches the association email, treat it as the owner.
        association = self.db.query(Association).filter(Association.id == organization_id).first()
        if association and user.email and association.email and user.email.lower() == association.email.lower():
            return True

        return False

    def _resolve_owner_user_ids(self, organization_id: str) -> List[str]:
        association = self.db.query(Association).filter(Association.id == organization_id).first()
        if association and association.email:
            matching_users = (
                self.db.query(User)
                .filter(User.email == association.email, User.is_active == True)  # noqa: E712
                .all()
            )
            owner_ids = [user.id for user in matching_users]
            if owner_ids:
                return owner_ids

        fallback_users = (
            self.db.query(User)
            .filter(User.role == UserRole.ASSOCIATION, User.is_active == True)  # noqa: E712
            .all()
        )
        return [user.id for user in fallback_users]

    def _resolve_facture_owner_organization_id(self, facture: Facture) -> str:
        """Resolve a valid association ID for a facture owner.

        Handles legacy/bad rows where facture.organization_id was accidentally set to a user ID.
        """
        org_id = str(facture.organization_id)
        association = self.db.query(Association).filter(Association.id == org_id).first()
        if association:
            return org_id

        # Legacy fallback: some rows were created with organization_id=user.id
        owner_user = self.user_repo.get_by_id(org_id)
        if owner_user:
            recovered_org_id = getattr(owner_user, "association_id", None)
            if recovered_org_id:
                recovered_association = (
                    self.db.query(Association).filter(Association.id == recovered_org_id).first()
                )
                if recovered_association:
                    logger.warning(
                        "Recovered invalid facture.organization_id=%s -> association_id=%s for facture=%s",
                        org_id,
                        recovered_org_id,
                        facture.id,
                    )
                    facture.organization_id = recovered_org_id
                    self.db.flush()
                    return str(recovered_org_id)

        raise ValueError(
            "Cette facture n'est pas liée à une association valide. "
            "Veuillez corriger l'organisation de la facture avant de contribuer."
        )

    def _notify_users(self, user_ids: List[str], title: str, message: str, related_id: str, link: str, data: dict) -> None:
        if not user_ids:
            return

        from app.services.notification_service import NotificationService

        notification_service = NotificationService(self.db)
        for user_id in user_ids:
            try:
                notification_service.notify_user(
                    user_id=user_id,
                    title=title,
                    message=message,
                    notification_type="Info",
                    link=link,
                    related_id=related_id,
                    push_data=data,
                )
            except Exception as exc:
                logger.error(f"Failed to notify user {user_id}: {exc}", exc_info=True)

    def _build_contributor_notification(self, contribution: Contribution) -> tuple[str, str, dict]:
        title = "Votre contribution a reçu une réponse"
        if contribution.status == "Acceptée":
            message = f"Votre prise en charge de {contribution.proposed_amount} TND a été acceptée."
        elif contribution.status == "Refusée":
            message = f"Votre prise en charge de {contribution.proposed_amount} TND a été refusée."
        else:
            message = f"La contribution de {contribution.proposed_amount} TND a été mise à jour."

        data = {
            "type": "contribution_response",
            "contribution_id": contribution.id,
            "facture_id": contribution.facture_id,
            "status": contribution.status,
        }
        return title, message, data

    def create_contribution_request(
        self,
        facture_id: str,
        contributor_id: str,
        contribution_data: ContributionRequestCreate,
    ) -> ContributionRequestResponse:
        """Create a new contribution request with remaining-balance validation."""
        contribution_record: Optional[Contribution] = None
        notification_payload: Optional[tuple[List[str], str, str, str, str, dict]] = None

        try:
            with self.db.begin_nested():
                facture = (
                    self.db.query(Facture)
                    .filter(Facture.id == facture_id)
                    .with_for_update()
                    .first()
                )
                if not facture:
                    raise ValueError(f"Facture {facture_id} not found")

                if facture.status == "Payée":
                    raise ValueError("Cette facture est déjà payée")

                contributor = self.user_repo.get_by_id(contributor_id)
                if not contributor:
                    raise ValueError(f"Contributor {contributor_id} not found")

                proposed_amount = Decimal(str(contribution_data.proposed_amount))
                if proposed_amount <= 0:
                    raise ValueError("Le montant proposé doit être supérieur à 0")

                remaining_amount = self._remaining_amount(facture_id, facture)
                if remaining_amount <= 0:
                    raise ValueError("Cette facture est déjà entièrement couverte")

                if proposed_amount > remaining_amount:
                    raise ValueError(
                        f"Le montant proposé dépasse le reste à payer ({remaining_amount} TND)"
                    )

                existing_pending = self.contribution_repo.get_by_facture_and_contributor(
                    facture_id,
                    contributor_id,
                )
                if existing_pending and existing_pending.status in ACTIVE_CONTRIBUTION_STATUSES:
                    raise ValueError("Vous avez déjà une demande active pour cette facture")

                owner_organization_id = self._resolve_facture_owner_organization_id(facture)

                contribution_record = Contribution(
                    facture_id=facture_id,
                    contributor_id=contributor_id,
                    owner_organization_id=owner_organization_id,
                    proposed_amount=proposed_amount,
                    description=contribution_data.description,
                    contributor_name=contributor.name,
                    contributor_phone=contributor.phone,
                    contributor_email=contributor.email,
                    status="En attente",
                )
                self.db.add(contribution_record)
                self.db.flush()

                owner_user_ids = self._resolve_owner_user_ids(owner_organization_id)
                title = "Nouvelle demande de prise en charge"
                message = (
                    f"{contributor.name} souhaite participer à la facture {facture.invoice_number} "
                    f"avec {proposed_amount} TND."
                )
                link = f"/factures/{facture_id}"
                notification_payload = (
                    owner_user_ids,
                    title,
                    message,
                    contribution_record.id,
                    link,
                    {
                        "type": "contribution_request",
                        "facture_id": facture_id,
                        "contribution_id": contribution_record.id,
                        "proposed_amount": str(proposed_amount),
                        "contributor_id": contributor_id,
                    },
                )

            if contribution_record is None:
                raise ValueError("Unable to create contribution request")

            if notification_payload:
                self._notify_users(*notification_payload)

            logger.info(
                f"Contribution request created: {contribution_record.id} for facture {facture_id} by user {contributor_id}"
            )
            return ContributionRequestResponse.from_orm(contribution_record)
        except Exception as e:
            logger.error(f"Error creating contribution request: {str(e)}")
            raise

    def get_contribution_request(self, contribution_id: str) -> Optional[ContributionRequestResponse]:
        contribution = self.contribution_repo.get_by_id(contribution_id)
        if contribution:
            return ContributionRequestResponse.from_orm(contribution)
        return None

    def get_contributions_for_facture(self, facture_id: str) -> List[ContributionRequestResponse]:
        contributions = self.contribution_repo.get_by_facture(facture_id)
        return [ContributionRequestResponse.from_orm(contribution) for contribution in contributions]

    def get_contributions_by_contributor(self, contributor_id: str) -> List[ContributionRequestResponse]:
        contributions = self.contribution_repo.get_by_contributor(contributor_id)
        return [ContributionRequestResponse.from_orm(contribution) for contribution in contributions]

    def get_contributions_for_organization(self, organization_id: str) -> List[ContributionRequestResponse]:
        contributions = self.contribution_repo.get_by_organization(organization_id)
        return [ContributionRequestResponse.from_orm(contribution) for contribution in contributions]

    def respond_to_contribution(
        self,
        contribution_id: str,
        update_data: ContributionRequestUpdate,
        current_user: Optional[User] = None,
    ) -> Optional[ContributionRequestResponse]:
        """Respond to a contribution request and auto-mark the facture paid when covered."""
        try:
            with self.db.begin_nested():
                contribution = (
                    self.db.query(Contribution)
                    .filter(Contribution.id == contribution_id)
                    .with_for_update()
                    .first()
                )
                if not contribution:
                    return None

                facture = (
                    self.db.query(Facture)
                    .filter(Facture.id == contribution.facture_id)
                    .with_for_update()
                    .first()
                )
                if not facture:
                    return None

                if current_user and not self._is_association_owner(current_user, contribution.owner_organization_id):
                    raise PermissionError("You can only respond to contributions for your organization")

                if contribution.status not in {"En attente"}:
                    raise ValueError("Cette demande a déjà été traitée")

                contribution.status = update_data.status
                contribution.response_message = update_data.response_message
                contribution.responded_at = datetime.utcnow()

                if update_data.status == "Acceptée":
                    accepted_total = Decimal("0")
                    for item in self.contribution_repo.get_by_facture(contribution.facture_id):
                        if item.id == contribution.id:
                            accepted_total += contribution.proposed_amount
                        elif item.status == "Acceptée":
                            accepted_total += Decimal(str(item.proposed_amount))

                    if accepted_total >= self._facture_total(facture):
                        facture.status = "Payée"
                        facture.paid_date = datetime.utcnow()

                response = ContributionRequestResponse.from_orm(contribution)
                contributor_id = contribution.contributor_id
                owner_notification = self._build_contributor_notification(contribution)

            # Notify the contributor after the DB transaction has committed.
            self._notify_users(
                [contributor_id],
                owner_notification[0],
                owner_notification[1],
                contribution_id,
                f"/factures/{contribution.facture_id}",
                owner_notification[2],
            )

            logger.info(f"Contribution {contribution_id} marked as {update_data.status}")
            return response
        except PermissionError:
            raise
        except Exception as e:
            logger.error(f"Error responding to contribution: {str(e)}")
            raise

    def get_facture_with_contributions(self, facture_id: str) -> Optional[FactureWithContributionsResponse]:
        try:
            facture = self.facture_repo.get_by_id(facture_id)
            if not facture:
                return None

            contributions = self.contribution_repo.get_by_facture(facture_id)
            totals = self.contribution_repo.get_facture_contribution_totals(facture_id)
            total_facture = self._facture_total(facture)
            accepted_amount = Decimal(str(totals.get("accepted", Decimal("0"))))
            paid_amount = Decimal(str(facture.paid_amount or Decimal("0")))
            remaining_amount = total_facture - paid_amount
            if remaining_amount < 0:
                remaining_amount = Decimal("0")

            contributions_by_status: dict[str, int] = {}
            for contribution in contributions:
                contributions_by_status[contribution.status] = contributions_by_status.get(contribution.status, 0) + 1

            return FactureWithContributionsResponse(
                id=facture.id,
                organization_id=facture.organization_id,
                invoice_number=facture.invoice_number,
                amount=facture.amount,
                tva_rate=facture.tva_rate,
                total_amount=facture.total_amount,
                description=facture.description,
                status=facture.status,
                paid_amount=paid_amount,
                due_date=facture.due_date,
                paid_date=facture.paid_date,
                created_at=facture.created_at,
                updated_at=facture.updated_at,
                total_contributions=len(contributions),
                total_contributed_amount=accepted_amount,
                contributions_by_status=contributions_by_status,
                contributions=[ContributionRequestResponse.from_orm(contribution) for contribution in contributions],
                remaining_amount=remaining_amount,
                is_fully_covered=remaining_amount <= 0,
            )
        except Exception as e:
            logger.error(f"Error getting facture with contributions: {str(e)}")
            raise

    def build_notification_payload(self, contribution_id: str) -> Optional[ContributionNotification]:
        try:
            contribution = self.contribution_repo.get_by_id(contribution_id)
            if not contribution:
                return None

            contributor = self.user_repo.get_by_id(contribution.contributor_id)
            if not contributor:
                return None

            contributor_profile = ContributorProfile(
                id=contributor.id,
                name=contributor.name,
                email=contributor.email,
                phone=contributor.phone,
                avatar=contributor.avatar,
                is_verified=contributor.is_verified or False,
            )
            message = contribution.description or f"{contributor.name} souhaite participer à cette facture"

            return ContributionNotification(
                contributor=contributor_profile,
                facture_id=contribution.facture_id,
                proposed_amount=contribution.proposed_amount,
                message=message,
                created_at=contribution.created_at,
            )
        except Exception as e:
            logger.error(f"Error building notification payload: {str(e)}")
            raise

    def calculate_contribution_summary(self, facture_id: str) -> dict:
        contributions = self.contribution_repo.get_by_facture(facture_id)
        facture = self.facture_repo.get_by_id(facture_id)

        if not facture:
            return {}

        total_facture = self._facture_total(facture)
        accepted_amount = sum((Decimal(str(item.proposed_amount)) for item in contributions if item.status == "Acceptée"), Decimal("0"))
        pending_amount = sum((Decimal(str(item.proposed_amount)) for item in contributions if item.status == "En attente"), Decimal("0"))
        remaining_amount = total_facture - accepted_amount - pending_amount
        if remaining_amount < 0:
            remaining_amount = Decimal("0")

        coverage_percentage = (accepted_amount / total_facture * 100) if total_facture > 0 else Decimal("0")

        return {
            "total_facture": total_facture,
            "accepted_amount": accepted_amount,
            "pending_amount": pending_amount,
            "remaining_amount": remaining_amount,
            "coverage_percentage": round(float(coverage_percentage), 2),
            "total_contributions_count": len(contributions),
            "accepted_contributions_count": len([item for item in contributions if item.status == "Acceptée"]),
            "pending_contributions_count": len([item for item in contributions if item.status == "En attente"]),
            "is_fully_covered": remaining_amount <= 0,
        }

    def get_my_contributions(self, user_id: str) -> List[ContributionRequestResponse]:
        return self.get_contributions_by_contributor(user_id)
