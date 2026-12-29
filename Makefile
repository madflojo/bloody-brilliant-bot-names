BLOOD ?= blood
WASM_CC ?= $(BLOOD_CC)
BUILD := build
SITE := $(BUILD)/site
WEB := web/index.html web/style.css web/app.mjs web/generator.mjs
SOURCES := $(filter-out %_tests.blood,$(wildcard *.blood))

.PHONY: build cli web check tests browser-tests

build: cli web

cli: $(BUILD)/botnames

web: $(SITE)/botnames.wasm $(patsubst web/%,$(SITE)/%,$(WEB))

$(BUILD)/botnames: $(SOURCES)
	mkdir -p $(BUILD)
	$(BLOOD) build --release -o $@

$(SITE)/botnames.wasm: $(SOURCES)
	mkdir -p $(SITE)
	$(if $(WASM_CC),BLOOD_CC="$(WASM_CC)") $(BLOOD) build botnames.generate_wasm --target wasm32-unknown-unknown --emit cdylib --release --opt z -o $@

$(SITE)/%: web/%
	mkdir -p $(SITE)
	cp $< $@

check:
	$(BLOOD) check
	$(BLOOD) lint

tests: build
	$(BLOOD) test
	node --test tests/parity.mjs

browser-tests: web
	node --test tests/browser.mjs
