$ErrorActionPreference = 'Stop'

$uvCmd = Get-Command uv -ErrorAction SilentlyContinue
$venvPython = $null

if ($env:VIRTUAL_ENV) {
    $venvPython = Join-Path $env:VIRTUAL_ENV 'Scripts\python.exe'
    if (-not (Test-Path $venvPython)) {
        throw "No se encontró Python en el entorno activo: $env:VIRTUAL_ENV"
    }
} else {
    $localVenv = Join-Path $PSScriptRoot '.venv'
    $localVenvPython = Join-Path $localVenv 'Scripts\python.exe'

    if (Test-Path $localVenvPython) {
        $venvPython = $localVenvPython
    } else {
        if ($uvCmd) {
            & $uvCmd.Source venv $localVenv
        } else {
            $pythonLauncher = Get-Command py -ErrorAction SilentlyContinue
            if ($pythonLauncher) {
                & $pythonLauncher.Source -3 -m venv $localVenv
            } else {
                $pythonCommand = Get-Command python -ErrorAction SilentlyContinue
                if (-not $pythonCommand) {
                    throw 'No se encontró uv, py ni python para crear el entorno virtual .venv.'
                }
                & $pythonCommand.Source -m venv $localVenv
            }
        }

        if ($LASTEXITCODE -ne 0) {
            throw 'No se pudo crear el entorno virtual .venv.'
        }

        $venvPython = $localVenvPython
    }
}

$requirementsPath = Join-Path $PSScriptRoot 'requirements.txt'
if (-not (Test-Path $requirementsPath)) {
    throw "No se encontró requirements.txt en: $requirementsPath"
}

if ($uvCmd) {
    & $uvCmd.Source pip install --python $venvPython -r $requirementsPath
    if ($LASTEXITCODE -ne 0) {
        throw 'No se pudieron instalar las dependencias de requirements.txt con uv.'
    }
} else {
    & $venvPython -m ensurepip --upgrade
    if ($LASTEXITCODE -ne 0) {
        throw 'No se pudo inicializar pip dentro del entorno virtual.'
    }

    & $venvPython -m pip install --upgrade pip
    if ($LASTEXITCODE -ne 0) {
        throw 'No se pudo actualizar pip dentro del entorno virtual.'
    }

    & $venvPython -m pip install -r $requirementsPath
    if ($LASTEXITCODE -ne 0) {
        throw 'No se pudieron instalar las dependencias de requirements.txt.'
    }
}