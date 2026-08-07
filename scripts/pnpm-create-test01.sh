#!/bin/bash

PROJECT_NAME="test01"
PROJECT_LOCATION="/tmp/shadcn-vue"
PROJECT_DIR="$PROJECT_LOCATION/$PROJECT_NAME"

rm -rf "$PROJECT_DIR" 
./index.js --verbose --cwd "$PROJECT_LOCATION" "$PROJECT_NAME" 
code "$PROJECT_DIR"