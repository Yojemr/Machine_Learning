param([switch]$SinPausa)

$ErrorActionPreference = 'Stop'
$raiz = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$entorno = Join-Path $raiz '.venv'
$estado = Join-Path $entorno 'chatbot-telegram.json'
$python = Join-Path $entorno 'Scripts\python.exe'
$bloqueo = $null

try {
    if (!(Test-Path -LiteralPath $entorno -PathType Container)) {
        Write-Output 'No hay un bot iniciado por el script.'
        return
    }
    try {
        $bloqueo = [IO.File]::Open((Join-Path $entorno 'chatbot-telegram.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
    } catch [IO.IOException] {
        if ($_.Exception.HResult -in -2147024864, -2147024863) {
            throw 'Hay otro inicio o cierre del bot en curso. Espera a que termine y vuelve a intentarlo.'
        }
        throw
    }

    if (!(Test-Path -LiteralPath $estado)) {
        Write-Output 'No hay un bot iniciado por el script.'
        return
    }

    $registro = Get-Content -LiteralPath $estado -Raw | ConvertFrom-Json
    $proceso = Get-Process -Id $registro.Id -ErrorAction SilentlyContinue
    if ($proceso -and $proceso.Path -eq $python -and
        "$($proceso.StartTime.ToUniversalTime().Ticks)" -eq $registro.Inicio) {
        # El lanzador de Python de Windows puede crear un proceso hijo.
        & taskkill.exe /PID $proceso.Id /T /F | Out-Null
        if ($LASTEXITCODE -ne 0 -and !$proceso.HasExited) {
            throw 'No se pudo cerrar el bot.'
        }
    }

    Remove-Item -LiteralPath $estado
    Write-Output 'Bot cerrado.'
} catch {
    if (!$SinPausa) { Write-Host $_.Exception.Message -ForegroundColor Red }
    throw
} finally {
    if ($bloqueo) { $bloqueo.Dispose() }
    if (!$SinPausa) { [void](Read-Host 'Pulsa Enter para salir de esta ventana') }
}
