#Requires -Version 5.1
<#
Respaldo de la base del PIA en Windows: pg_dump en formato personalizado, suma SHA-256 y rotación. Hace lo
mismo que instalacion/respaldo.sh. Probado con PowerShell 7 en Linux; NO en un Windows Server.

  powershell -NoProfile -ExecutionPolicy Bypass -File respaldo.ps1
  powershell -NoProfile -ExecutionPolicy Bypass -File respaldo.ps1 -Etiqueta antes-de-actualizar

La contraseña no va aquí: la lee pg_dump del archivo de -Contrasenas, que tiene una sola línea,
127.0.0.1:5432:pia:pia_dueno:CLAVE, y que solo deben poder leer los administradores y SYSTEM.
#>
param(
  [string]$Carpeta = 'C:\pia\respaldos',
  [ValidateRange(1, 3650)][int]$Diarios = 14,
  [ValidateRange(0, 1200)][int]$Mensuales = 12,
  [string]$Base = 'pia',
  [string]$Usuario = 'pia_dueno',
  [string]$Programas = 'C:\Program Files\PostgreSQL\17\bin',
  [string]$Contrasenas = 'C:\pia\config\pgpass.conf',
  [ValidatePattern('^[A-Za-z0-9._-]*$')][string]$Etiqueta = ''
)
$ErrorActionPreference = 'Stop'
$env:PGPASSFILE = $Contrasenas

function Quitar-Sobrantes([string]$De, [int]$Conservar) {
  Get-ChildItem -Path $De -Filter 'pia-*.dump' | Sort-Object Name -Descending | Select-Object -Skip $Conservar | ForEach-Object {
    Remove-Item -LiteralPath $_.FullName
    Remove-Item -LiteralPath "$($_.FullName).sha256" -ErrorAction SilentlyContinue
  }
}

$carpetaDiarios = Join-Path $Carpeta 'diarios'
$carpetaMensuales = Join-Path $Carpeta 'mensuales'
$conNombre = Join-Path $Carpeta 'con-nombre'
New-Item -ItemType Directory -Force -Path $carpetaDiarios, $carpetaMensuales, $conNombre | Out-Null

$fecha = Get-Date -Format 'yyyy-MM-dd_HHmmss'
if ($Etiqueta) { $destino = Join-Path $conNombre "pia-$fecha-$Etiqueta.dump" } else { $destino = Join-Path $carpetaDiarios "pia-$fecha.dump" }
$parcial = "$destino.parcial"
try {
  & (Join-Path $Programas 'pg_dump') --host=127.0.0.1 --username=$Usuario --no-password --format=custom --dbname=$Base --file=$parcial
  if ($LASTEXITCODE -ne 0) { throw 'pg_dump falló; no se guardó ningún respaldo ni se borró ninguno anterior.' }
  $indice = & (Join-Path $Programas 'pg_restore') --list $parcial
  if ($LASTEXITCODE -ne 0 -or -not ($indice -match 'TABLE DATA public pia_paquetes_publicados')) { throw 'El archivo no es un respaldo del PIA que se pueda leer.' }
  Move-Item -LiteralPath $parcial -Destination $destino
} finally {
  if (Test-Path -LiteralPath $parcial) { Remove-Item -LiteralPath $parcial }
}
$suma = (Get-FileHash -Algorithm SHA256 -LiteralPath $destino).Hash.ToLowerInvariant()
Set-Content -LiteralPath "$destino.sha256" -Value "$suma  $(Split-Path -Leaf $destino)" -Encoding ascii

if (-not $Etiqueta) {
  if ($Mensuales -gt 0 -and -not (Get-ChildItem -Path $carpetaMensuales -Filter "pia-$($fecha.Substring(0, 7))-*.dump")) {
    Copy-Item -LiteralPath $destino, "$destino.sha256" -Destination $carpetaMensuales
  }
  Quitar-Sobrantes $carpetaDiarios $Diarios
  Quitar-Sobrantes $carpetaMensuales $Mensuales
}
Write-Output "Respaldo listo: $destino ($((Get-Item -LiteralPath $destino).Length) bytes)"
