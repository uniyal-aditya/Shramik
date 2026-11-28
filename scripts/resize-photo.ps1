# Resizes a JPEG to a target width, keeping the aspect ratio.
# Uses the imaging support built into Windows, so the project needs no new dependency.
param(
  [Parameter(Mandatory = $true)][string]$Source,
  [Parameter(Mandatory = $true)][string]$Destination,
  [int]$Width = 720,
  [int]$Quality = 78
)

Add-Type -AssemblyName System.Drawing

$image = [System.Drawing.Image]::FromFile((Resolve-Path $Source))
try {
  $height = [int][Math]::Round($image.Height * ($Width / $image.Width))
  $bitmap = New-Object System.Drawing.Bitmap($Width, $height)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.DrawImage($image, 0, 0, $Width, $height)
  $graphics.Dispose()

  $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
    Where-Object { $_.MimeType -eq 'image/jpeg' }
  $params = New-Object System.Drawing.Imaging.EncoderParameters(1)
  $params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
    [System.Drawing.Imaging.Encoder]::Quality, [long]$Quality)
  $bitmap.Save($Destination, $codec, $params)
  $bitmap.Dispose()
} finally {
  $image.Dispose()
}

$out = Get-Item $Destination
Write-Output "$($out.Name) $($Width)x$($out.Length) bytes"
