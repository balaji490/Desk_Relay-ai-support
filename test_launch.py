import socket
import pytest
import launch


def test_launcher_reserves_only_loopback():
    with launch.bind_listener(True, 0) as first:
        address, port = first.getsockname()
        assert address == "127.0.0.1"
        assert port > 0
        first.listen(1)
        with launch.bind_listener(True, port) as second:
            other, fallback = second.getsockname()
            assert other == address
            assert fallback not in (0, port)
            second.listen(1)
            with socket.create_connection((other, fallback), timeout=2):
                conn, _ = second.accept()
                conn.close()
        with pytest.raises(OSError):
            launch.bind_listener(False, port)


def test_launcher_uses_selected_url(monkeypatch, tmp_path):
    calls=[]
    monkeypatch.setattr(launch.sys, "platform", "win32")
    monkeypatch.setenv("ProgramFiles", str(tmp_path))
    browser = tmp_path / "Google/Chrome/Application/chrome.exe"
    browser.parent.mkdir(parents=True)
    browser.touch()
    monkeypatch.setattr(launch.subprocess, "Popen", lambda args: calls.append(args))
    launch.open_window("http://127.0.0.1:39999")
    assert calls == [[str(browser), "--new-window", "http://127.0.0.1:39999"]]
