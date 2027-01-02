BLOOD ?= blood
WASM_CC ?= $(BLOOD_CC)
BUILD := build
SITE := $(BUILD)/site
LINUX_ARCHIVE := botnames-linux-x86_64.tar.gz
MACOS_ARCHIVE := botnames-macos-arm64.tar.gz
WEB := web/mascot.webp web/favicon.png web/index.html web/index.md web/style.css web/app.mjs web/analytics.mjs web/generator.mjs web/techbro-cues.json web/food-cues.json web/cryptid-cues.json web/job-cues.json web/social-card.png web/sitemap.xml web/llms.txt
WEB_ASSETS := $(patsubst web/%,$(SITE)/%,$(WEB))
DOCS := SDK ARCHITECTURE
DOC_PAGES := $(addprefix $(SITE)/docs/,$(addsuffix .html,$(DOCS)))
DOC_SOURCES := $(addprefix $(SITE)/docs/,$(addsuffix .md,$(DOCS)))
DOC_RENDER := scripts/render-doc.mjs package-lock.json
NOTICE_FILES := LICENSE licenses/blood/LICENSE licenses/blood/THIRD-PARTY-NOTICES.md licenses/blood/UNICODE-LICENSE.txt
BUILD_NOTICES := $(addprefix $(BUILD)/,$(NOTICE_FILES))
SITE_NOTICES := $(addprefix $(SITE)/,$(NOTICE_FILES))
BLOOD_UNIT_REPORT = node scripts/report-blood-unit-tests.mjs "$(BLOOD)"
CATALOGS := src/job_catalog.blood src/themes/techbro_catalog.blood src/themes/food_catalog.blood src/themes/cryptids_catalog.blood src/themes/resource_catalog.blood
SOURCES := $(CATALOGS) package.blood workspace.blood app/package.blood $(filter-out %_tests.blood,$(wildcard app/src/*.blood)) $(filter-out %_tests.blood,$(wildcard src/*.blood src/themes/*.blood))
PREVIEW_SOURCES := preview/package.blood preview/package.lock preview/src/main.blood

.PHONY: build cli web preview check tests unit-report browser-tests linux-archive macos-archive update-techbro-names update-food-names update-cryptid-names update-resource-names update-job-cues verify-selector performance-check

build: cli web

cli: $(BUILD)/botnames $(BUILD_NOTICES)

preview: $(BUILD)/botnames-preview

linux-archive: cli preview $(BUILD)/Dockerfile
	test "$$(uname -s)-$$(uname -m)" = Linux-x86_64
	tar -czf $(BUILD)/$(LINUX_ARCHIVE) -C $(BUILD) botnames botnames-preview LICENSE licenses
	cd $(BUILD) && sha256sum $(LINUX_ARCHIVE) > $(LINUX_ARCHIVE).sha256

macos-archive: cli preview
	test "$$(uname -s)-$$(uname -m)" = Darwin-arm64
	test "$$(lipo -archs $(BUILD)/botnames)" = arm64
	COPYFILE_DISABLE=1 tar -czf $(BUILD)/$(MACOS_ARCHIVE) -C $(BUILD) botnames botnames-preview LICENSE licenses
	cd $(BUILD) && shasum -a 256 $(MACOS_ARCHIVE) > $(MACOS_ARCHIVE).sha256

web: $(SITE)/botnames.wasm $(WEB_ASSETS) $(SITE)/guide.html $(SITE)/install-cli.sh $(DOC_PAGES) $(DOC_SOURCES) $(SITE_NOTICES)

$(SITE)/install-cli.sh: scripts/install-cli.sh
	mkdir -p $(@D)
	cp $< $@

$(BUILD_NOTICES): $(BUILD)/%: %
	mkdir -p $(@D)
	cp $< $@

$(SITE_NOTICES): $(SITE)/%: $(BUILD)/%
	mkdir -p $(@D)
	cp $< $@

$(BUILD)/botnames: app/src/main.blood $(SOURCES)
	mkdir -p $(BUILD)
	$(BLOOD) build botnames_app.main --release -o $@

$(BUILD)/botnames-preview: $(PREVIEW_SOURCES)
	mkdir -p $(BUILD)
	@set -eu; \
	  store=$$(mktemp -d); \
	  trap 'rm -rf "$$store"' EXIT; \
	  export BLOOD_DB="$$store"; \
	  cd preview; \
	  $(BLOOD) pkg fetch; \
	  BLOOD_OFFLINE=1 $(BLOOD) check; \
	  BLOOD_OFFLINE=1 $(BLOOD) lint; \
	  BLOOD_OFFLINE=1 $(BLOOD) build --release -o ../$@

$(BUILD)/Dockerfile: preview/Dockerfile
	mkdir -p $(BUILD)
	cp $< $@

$(SITE)/botnames.wasm: app/src/wasm.blood $(SOURCES)
	mkdir -p $(SITE)
	$(if $(WASM_CC),BLOOD_CC="$(WASM_CC)") $(BLOOD) build botnames_app.generate_wasm --target wasm32-unknown-unknown --emit cdylib --release --opt z -o $@

$(DOC_SOURCES): $(SITE)/docs/%.md: docs/%.md
	mkdir -p $(@D)
	cp $< $@

$(SITE)/guide.html: web/index.md $(DOC_RENDER)
	mkdir -p $(@D)
	node scripts/render-doc.mjs $< guide.html index.md > $@.tmp && mv $@.tmp $@

$(DOC_PAGES): $(SITE)/docs/%.html: docs/%.md $(DOC_RENDER)
	mkdir -p $(@D)
	node scripts/render-doc.mjs $< docs/$*.html docs/$*.md > $@.tmp && mv $@.tmp $@

$(WEB_ASSETS): $(SITE)/%: web/%
	mkdir -p $(SITE)
	cp $< $@

update-techbro-names:
	node scripts/project-techbro-names.mjs --write
	node scripts/project-job-cues.mjs --write

update-food-names:
	node scripts/project-food-names.mjs --write
	node scripts/project-job-cues.mjs --write

update-cryptid-names:
	node scripts/project-cryptid-names.mjs --write
	node scripts/project-job-cues.mjs --write

update-resource-names:
	node scripts/project-resource-names.mjs --write

update-job-cues:
	node scripts/project-job-cues.mjs --write

check:
	node scripts/project-techbro-names.mjs --check
	node scripts/project-food-names.mjs --check
	node scripts/project-cryptid-names.mjs --check
	node scripts/project-resource-names.mjs --check
	node scripts/project-job-cues.mjs --check
	$(BLOOD) check
	$(BLOOD) lint

tests: build
	$(if $(UNIT_TEST_REPORT),$(BLOOD_UNIT_REPORT),$(BLOOD) test)
	BLOOD="$(BLOOD)" node --test tests/parity.mjs tests/projection.mjs tests/unit-report.mjs tests/library-import.mjs tests/build-dependencies.mjs

unit-report:
	$(BLOOD_UNIT_REPORT)

browser-tests: web
	./node_modules/.bin/bloodwright test --workers 1 --reuse-browser tests/browser.mjs

verify-selector: build
	node --test tests/verify-selector.mjs

performance-check:
	node scripts/check-performance.mjs "$(BLOOD)"
