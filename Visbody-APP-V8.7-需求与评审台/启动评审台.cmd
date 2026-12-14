@echo off
setlocal
pushd "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  python start_review.py
) else (
  py -3 start_review.py
)
if errorlevel 1 (
  echo Please install Python 3 and extract the entire folder before starting.
  pause
)
popd
