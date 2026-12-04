@echo off
setlocal EnableExtensions
chcp 65001 >nul
title SplitWallet - Subir a GitHub

rem ============================================================
rem  subir-a-github.bat
rem  Doble clic para: comprobar que compila, guardar los cambios
rem  (commit) y subirlos a GitHub. Vercel publica la web solo.
rem ============================================================

cd /d "%~dp0"

echo.
echo  ==========================================
echo    SplitWallet  ^>  subir cambios a GitHub
echo  ==========================================
echo.

rem --- 1. Comprobar que Git está instalado ---
where git >nul 2>nul
if errorlevel 1 (
  echo  [X] No encuentro Git. Instálalo desde https://git-scm.com/download/win
  goto :fin_error
)

rem --- 2. Comprobar que esta carpeta es un repositorio ---
git rev-parse --is-inside-work-tree >nul 2>nul
if errorlevel 1 (
  echo  [X] Esta carpeta no es un repositorio de Git.
  goto :fin_error
)

rem --- 3. Asegurar el remoto de GitHub ---
git remote get-url origin >nul 2>nul
if errorlevel 1 (
  echo  Añadiendo el remoto de GitHub...
  git remote add origin https://github.com/campayoo/SplitWallet.git
)

for /f "delims=" %%b in ('git branch --show-current') do set "RAMA=%%b"
if "%RAMA%"=="" set "RAMA=main"

rem --- 3b. Colocar los workflows de GitHub Actions (web de guía y releases) ---
if exist "tools\workflows\*.yml" (
  if not exist ".github\workflows" mkdir ".github\workflows"
  copy /Y "tools\workflows\*.yml" ".github\workflows\" >nul
)

rem --- 4. Comprobar que la app compila antes de subirla ---
where npm >nul 2>nul
if errorlevel 1 (
  echo  [!] No encuentro npm: me salto la comprobación del build.
) else (
  if not exist "node_modules" (
    echo  Instalando dependencias, la primera vez tarda un poco...
    call npm install
    if errorlevel 1 goto :fin_error
  )
  echo  Comprobando que la app compila ^(npm run build^)...
  call npm run build
  if errorlevel 1 (
    echo.
    echo  [X] El build ha fallado. No subo nada para no romper la web.
    echo      Revisa los errores de arriba.
    goto :fin_error
  )
  echo  [OK] Compila correctamente.
)

rem --- 5. Mostrar qué ha cambiado ---
echo.
echo  Cambios que se van a subir:
echo  ------------------------------------------
git status --short
echo  ------------------------------------------
echo.

rem --- 6. Mensaje del commit ---
set "MENSAJE="
set /p "MENSAJE= Escribe el mensaje del commit (Enter = mensaje por defecto): "
if "%MENSAJE%"=="" set "MENSAJE=Actualizar SplitWallet"

rem --- 7. Commit (si hay algo que guardar) ---
git add -A
git diff --cached --quiet
if errorlevel 1 (
  git commit -m "%MENSAJE%"
  if errorlevel 1 goto :fin_error
) else (
  echo  No hay cambios nuevos que guardar; subo los commits pendientes.
)

rem --- 8. Subir a GitHub ---
echo.
echo  Subiendo a GitHub ^(rama %RAMA%^)...
git push -u origin %RAMA%
if errorlevel 1 (
  echo.
  echo  [!] GitHub ha rechazado la subida. Probablemente haya cambios en GitHub
  echo      que no tienes en local. Intento traerlos y volver a subir...
  git pull --rebase origin %RAMA%
  if errorlevel 1 (
    echo  [X] Hay conflictos. Resuélvelos y vuelve a ejecutar este archivo.
    goto :fin_error
  )
  git push -u origin %RAMA%
  if errorlevel 1 goto :fin_error
)

rem --- 9. (Opcional) Publicar una versión descargable en GitHub Releases ---
echo.
set "VERSION="
set /p "VERSION= ¿Publicar versión descargable? Escribe el número (ej. 2.0.0) o Enter para saltar: "
if not "%VERSION%"=="" (
  if /i not "%VERSION:~0,1%"=="v" set "VERSION=v%VERSION%"
)
if not "%VERSION%"=="" (
  git tag %VERSION%
  if errorlevel 1 (
    echo  [!] La versión %VERSION% ya existe. Usa otro número la próxima vez.
  ) else (
    git push origin %VERSION%
    echo  [OK] GitHub está creando la release %VERSION% con SplitWallet.html.
  )
)

echo.
echo  ==========================================
echo    [OK] Subido. En 1-2 minutos estará en:
echo    App:   https://split-wallet-ten.vercel.app
echo    Guía:  https://campayoo.github.io/SplitWallet/
echo  ==========================================
echo.
set "ABRIR="
set /p "ABRIR= ¿Abrir la guía en el navegador? (S/N): "
if /i "%ABRIR%"=="S" start "" "https://campayoo.github.io/SplitWallet/"
goto :fin

:fin_error
echo.
echo  No se ha completado la subida.
echo.
pause
exit /b 1

:fin
echo.
pause
exit /b 0
