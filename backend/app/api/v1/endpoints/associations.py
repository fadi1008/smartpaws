"""Association endpoints"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ....core.dependencies import get_db
from ....models.association import Association
from ....schemas.association import AssociationResponse

router = APIRouter(prefix="/associations", tags=["associations"])


@router.get("/{association_id}", response_model=AssociationResponse)
async def get_association(
    association_id: str,
    db: Session = Depends(get_db),
):
    association = db.query(Association).filter(Association.id == association_id).first()
    if not association:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Association not found")
    return association
