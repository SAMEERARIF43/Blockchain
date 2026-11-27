"""Pydantic schemas for stock metadata."""

from pydantic import BaseModel


class Stock(BaseModel):
    symbol: str
    name: str
    sector: str
    data_as_of: str


class StocksResponse(BaseModel):
    stocks: list[Stock]
    data_as_of: str
