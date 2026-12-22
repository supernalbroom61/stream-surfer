@echo off
title Stream Surfer TV test
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0hub.ps1" -Test
