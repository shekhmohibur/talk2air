from django.shortcuts import render


def chat_room(request, mode):
    if mode not in ("voice", "text"):
        mode = "voice"
    return render(request, "chat/room.html", {"mode": mode})