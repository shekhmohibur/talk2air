import uuid
from django.db import models
from apps.chat.models import TalkSession


class GameSession(models.Model):
    TIC_TAC_TOE = "tic_tac_toe"
    GAME_CHOICES = [(TIC_TAC_TOE, "Tic-Tac-Toe")]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    talk_session = models.ForeignKey(TalkSession, on_delete=models.CASCADE, related_name="games")
    game_type = models.CharField(max_length=32, choices=GAME_CHOICES, default=TIC_TAC_TOE)
    state_json = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)