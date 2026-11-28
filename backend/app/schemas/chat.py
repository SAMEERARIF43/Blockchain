"""Pydantic schemas for the chat endpoint."""

from typing import Optional

from pydantic import BaseModel


class ChatRequest(BaseModel):
    message: str
    symbols: list[str]
    active_symbol: Optional[str] = None


class ChatResponse(BaseModel):
    reply: str
    sources: list[str]
    model_version: str
    data_as_of: str
    disclaimer: str
