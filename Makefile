.PHONY: help setup deps serve serve-full build pages offline test deploy clean

PYTHON ?= python
ifeq ($(OS),Windows_NT)
  VENV_PY := .venv/Scripts/python.exe
else
  VENV_PY := .venv/bin/python
endif

help:
	@echo "make setup   安装 Astro 和 Markdown 依赖"
	@echo "make serve   启动本地开发站"
	@echo "make build   构建并校验根目录静态站"
	@echo "make pages   构建 GitHub Pages 子目录版"
	@echo "make offline 构建可直接打开的离线包"
	@echo "make test    检查类型并运行浏览器回归"
	@echo "make deploy  发布到 gh-pages 分支"

setup: $(VENV_PY) deps

$(VENV_PY):
	$(PYTHON) -m venv .venv

deps: $(VENV_PY)
	$(VENV_PY) -m pip install -r requirements-wiki.txt
	npm ci

serve serve-full:
	npm run dev

build:
	npm run build

pages: export WIKI_PAGES=1
pages:
	npm run build

offline:
	npm run offline

test: build
	npm run check
	npm test

deploy: export WIKI_COUNTER=1
deploy: pages
	$(VENV_PY) -m pip install ghp-import==2.1.0
	$(VENV_PY) -m ghp_import -p -b gh-pages dist-pages

clean:
	node -e "for(const folder of ['.astro','.wiki','dist','dist-pages','dist-offline'])require('node:fs').rmSync(folder,{recursive:true,force:true})"
