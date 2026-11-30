param([switch]$SinPausa)

$ErrorActionPreference = 'Stop'
$raiz = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$entorno = Join-Path $raiz '.venv'
$python = Join-Path $entorno 'Scripts\python.exe'
$estado = Join-Path $entorno 'chatbot-telegram.json'
$salida = Join-Path $entorno 'chatbot-telegram.log'
$errores = Join-Path $entorno 'chatbot-telegram-error.log'
$bloqueo = $null
$proceso = $null
$iniciado = $false

function Abrir-Bloqueo {
    try {
        return [IO.File]::Open((Join-Path $entorno 'chatbot-telegram.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
    } catch [IO.IOException] {
        if ($_.Exception.HResult -in -2147024864, -2147024863) {
            throw 'Hay otro inicio o cierre del bot en curso. Espera a que termine y vuelve a intentarlo.'
        }
        throw
    }
}

function Obtener-BotActivo {
    if (!(Test-Path -LiteralPath $estado)) { return }
    $registro = Get-Content -LiteralPath $estado -Raw | ConvertFrom-Json
    $activo = Get-Process -Id $registro.Id -ErrorAction SilentlyContinue
    if ($activo -and $activo.Path -eq $python -and
        "$($activo.StartTime.ToUniversalTime().Ticks)" -eq $registro.Inicio) {
        return $activo
    }
    Remove-Item -LiteralPath $estado
}

function Mostrar-BotActivo {
    Write-Output 'El bot ya está iniciado.'
    if (Test-Path -LiteralPath $salida) {
        Get-Content -LiteralPath $salida -Encoding UTF8 -TotalCount 1
    }
}

try {
    if (!(Test-Path -LiteralPath $python -PathType Leaf)) {
        throw 'No se encontró Python en el .venv principal del repositorio.'
    }
    # Revisa si el bot ya está activo y libera el bloqueo antes de pedir el token.
    $bloqueo = Abrir-Bloqueo
    if (Obtener-BotActivo) {
        Mostrar-BotActivo
        return
    }
    $bloqueo.Dispose()
    $bloqueo = $null

    & $python -B -c 'import telebot'
    if ($LASTEXITCODE -ne 0) {
        throw 'Instala pyTelegramBotAPI con los requisitos del README del chatbot.'
    }

    $pedirToken = [string]::IsNullOrWhiteSpace($env:TELEGRAM_BOT_TOKEN)
    if ($pedirToken) {
        $secreto = Read-Host 'Token de BotFather' -AsSecureString
        try {
            if ($secreto.Length -eq 0) { throw 'No se ingresó el token.' }
            $env:TELEGRAM_BOT_TOKEN = [Net.NetworkCredential]::new('', $secreto).Password
        } finally {
            $secreto.Dispose()
        }
    }
    try {
        $bloqueo = Abrir-Bloqueo
        if (Obtener-BotActivo) {
            Mostrar-BotActivo
            return
        }
        $proceso = Start-Process -FilePath $python -ArgumentList @('-B', '-X', 'utf8', '-u', 'bot.py') `
            -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru `
            -RedirectStandardOutput $salida -RedirectStandardError $errores
    } finally {
        if ($pedirToken) {
            Remove-Item Env:TELEGRAM_BOT_TOKEN -ErrorAction SilentlyContinue
        }
    }

    @{ Id = $proceso.Id; Inicio = "$($proceso.StartTime.ToUniversalTime().Ticks)" } |
        ConvertTo-Json | Set-Content -LiteralPath $estado -Encoding UTF8

    $limite = [DateTime]::UtcNow.AddSeconds(50)
    do {
        if ($proceso.HasExited) { break }
        $mensaje = Get-Content -LiteralPath $salida -Encoding UTF8 -TotalCount 1
        if ($mensaje -like 'Bot en ejecución:*') {
            $iniciado = $true
            Write-Output $mensaje
            return
        }
        Start-Sleep -Milliseconds 300
    } while ([DateTime]::UtcNow -lt $limite)

    $detalle = Get-Content -LiteralPath $errores -Encoding UTF8 -TotalCount 1
    if ($detalle -like 'TELEGRAM_BOT_TOKEN no tiene*' -or $detalle -like 'No se pudo verificar*') {
        throw $detalle
    }
    throw "No se pudo iniciar el bot. Revisa la conexión y el registro de arranque en $errores."
} catch {
    if (!$SinPausa) { Write-Host $_.Exception.Message -ForegroundColor Red }
    throw
} finally {
    try {
        if ($proceso -and !$iniciado) {
            if (!$proceso.HasExited) {
                & taskkill.exe /PID $proceso.Id /T /F | Out-Null
                if ($LASTEXITCODE -ne 0 -and !$proceso.HasExited) {
                    throw 'No se pudo detener el inicio del bot. Ejecuta cerrar_bot.ps1.'
                }
            }
            if (Test-Path -LiteralPath $estado) { Remove-Item -LiteralPath $estado }
        }
    } finally {
        if ($bloqueo) { $bloqueo.Dispose() }
        if (!$SinPausa) { [void](Read-Host 'Pulsa Enter para salir de esta ventana') }
    }
}
