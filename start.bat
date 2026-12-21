@echo off
cd /d "%~dp0"
start "" http://localhost:8642/
python serve.py 8642
