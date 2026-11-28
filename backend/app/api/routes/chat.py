"""Chat route — POST /api/v1/chat"""

from fastapi import APIRouter, Body, HTTPException

from backend.app.api.routes.signals import _STOCK_SYMBOLS, _validate_symbols
from backend.app.repositories.fixture_repo import get_model_version, get_signal_data_as_of
from backend.app.schemas.chat import ChatRequest, ChatResponse
from backend.app.services.chat_service import DISCLAIMER, _mentioned_symbols, answer_question

router = APIRouter()


def _chat_unavailable() -> HTTPException:
    return HTTPException(
        status_code=503,
        detail={
            "error": {
                "code": "chat_unavailable",
                "message": "Chat service is temporarily unavailable",
            }
        },
    )


@router.post("/chat", response_model=ChatResponse)
async def post_chat(body: ChatRequest = Body(...)):
    symbols = _validate_symbols(body.symbols)

    # Include the currently-viewed symbol so context-free questions still work.
    active = (body.active_symbol or "").strip().upper()
    if active in _STOCK_SYMBOLS and active not in symbols:
        symbols = symbols + [active]

    try:
        reply = answer_question(body.message, symbols)
    except Exception:
        raise _chat_unavailable()
    if not reply:
        raise _chat_unavailable()

    # The service appends the disclaimer inline; the API exposes it as a field.
    suffix = f"\n\n{DISCLAIMER}"
    if reply.endswith(suffix):
        reply = reply[: -len(suffix)]

    sources = _mentioned_symbols(body.message or "", symbols) or symbols
    return ChatResponse(
        reply=reply,
        sources=sources,
        model_version=get_model_version(),
        data_as_of=get_signal_data_as_of(),
        disclaimer=DISCLAIMER,
    )
