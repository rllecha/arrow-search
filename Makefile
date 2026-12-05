# Packages the Arrow Search browser extension. There is no build step: the
# repository folder itself can be loaded as an unpacked extension.
#   make          package build/arrow-search.zip
#   make check    check the syntax of the scripts and manifest (needs Node.js)
#   make test     test the commit-message rules and release versioning
#   make e2e      test the extension in Chrome with Playwright (needs Node.js)
#   make icons    render icon.svg into the PNG icons (needs ffmpeg and Chromium)
#   make clean    remove build output
#   make hooks    enforce Conventional Commits in this clone (also done by `make`)
# The version defaults to the latest git tag; override with e.g. make VERSION=1.8.0

VERSION ?= $(patsubst v%,%,$(or $(shell git describe --tags --abbrev=0 --match 'v[0-9]*' 2>/dev/null),v0.0.0))
BUILD := build
DIR := $(BUILD)/arrow-search
ZIP := $(BUILD)/arrow-search.zip
SCRIPTS := background.js content.js
ICONS := icon-16.png icon-32.png icon-48.png icon-128.png

.PHONY: all zip check test e2e icons clean hooks

all: zip

# The packaged manifest gets VERSION; the one in the repository is left alone
zip: hooks
	rm -rf $(DIR) $(ZIP)
	mkdir -p $(DIR)
	cp $(SCRIPTS) $(ICONS) $(DIR)/
	sed 's/"version": "[^"]*"/"version": "$(VERSION)"/' manifest.json > $(DIR)/manifest.json
	cd $(DIR) && zip -qX ../arrow-search.zip manifest.json $(SCRIPTS) $(ICONS)
	@echo "Built $(ZIP) (version $(VERSION))"

check:
	@for f in $(SCRIPTS); do node --check $$f || exit 1; done
	@node -e 'JSON.parse(require("fs").readFileSync("manifest.json", "utf8"))'

test:
	tools/test-release.sh

# npm only runs when the dependencies change; the Chrome download is skipped if present
e2e: node_modules/.package-lock.json
	npx playwright install --no-shell chromium
	npm test

node_modules/.package-lock.json: package-lock.json
	npm ci
	@touch $@

icons:
	tools/render-icons.sh

# Point git at the versioned hooks in .githooks/ (the commit-msg check)
hooks:
	@git rev-parse --git-dir >/dev/null 2>&1 && git config core.hooksPath .githooks || true

clean:
	rm -rf $(BUILD) test-results playwright-report
