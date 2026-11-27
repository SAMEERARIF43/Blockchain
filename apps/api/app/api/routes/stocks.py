"""Stock routes — GET /api/v1/stocks"""

from fastapi import APIRouter
from app.services.stock_service import list_stocks

router = APIRouter()


@router.get("/stocks")
async def get_stocks():
    return await list_stocks()
