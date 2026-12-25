"""Windows built-in OCR. The fixed command reads only base64 data from stdin."""
import base64
import os
from pathlib import Path
import subprocess
from fastapi import HTTPException

OCR=r"""
$ErrorActionPreference="Stop"
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.Streams.InMemoryRandomAccessStream,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null
$generic=([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Length -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation' + [char]96 + '1' } | Select-Object -First 1)
function Receive-OcrResult($op,$type) {
    $task=$generic.MakeGenericMethod($type).Invoke($null,@($op))
    $task.GetAwaiter().GetResult()
}
function Read-BitmapText($stream) {
    $decoder=Receive-OcrResult ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
    if ([long]$decoder.PixelHeight*$decoder.PixelWidth -gt 16000000) { throw 'image size' }
    $bitmap=Receive-OcrResult ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $res=Receive-OcrResult ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
    $bitmap.Dispose()
    $res.Lines.Text -join [Environment]::NewLine
}
$engine=[Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
$data=[Convert]::FromBase64String([Console]::In.ReadToEnd())
$inputStream=[System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream([IO.MemoryStream]::new($data))
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
[Console]::WriteLine((Read-BitmapText $inputStream))
$inputStream.Dispose()
"""

def recognize(data):
    message="Could not read this image. Use a clear PNG or JPG, a JPEG scan of up to eight pages or a PDF with selectable text."
    if os.name!="nt":
        raise HTTPException(422,"Image OCR requires Windows with an installed recognition language.")
    ps=Path(os.environ["SystemRoot"])/"System32/WindowsPowerShell/v1.0/powershell.exe"
    try:
        result=subprocess.run([str(ps),"-NoProfile","-NonInteractive","-Command",OCR],
            input=base64.b64encode(data),stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,
            timeout=40,check=True,creationflags=subprocess.CREATE_NO_WINDOW)
        texts=result.stdout.decode("utf8").rstrip('\f').split('\f')
        if any(t.strip() for t in texts):
            return texts
    except (OSError,UnicodeError,subprocess.SubprocessError):
        pass
    raise HTTPException(422,message)
