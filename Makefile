# Brevox developer Makefile — thin wrapper over cargo/npm gates.
.PHONY: all check test lint fmt build app clean

all: check test lint

check:
	cd brevox/src-tauri && cargo check --all-targets

test:
	cd brevox/src-tauri && cargo test

lint:
	cd brevox/src-tauri && cargo clippy --all-targets -- -D warnings

fmt:
	cd brevox/src-tauri && cargo fmt --check

app:
	npm --prefix brevox/app run build

build: app
	cd brevox/src-tauri && cargo build --release

clean:
	cd brevox/src-tauri && cargo clean
	rm -rf brevox/app/dist brevox/app/node_modules
