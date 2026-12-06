# Brevox developer Makefile — thin wrapper over cargo/npm gates.
.PHONY: all check test lint fmt build frontend clean

all: check test lint

check:
	cd src-tauri && cargo check --all-targets

test:
	cd src-tauri && cargo test

lint:
	cd src-tauri && cargo clippy --all-targets -- -D warnings

fmt:
	cd src-tauri && cargo fmt --check

frontend:
	npm --prefix frontend run build

build: frontend
	cd src-tauri && cargo build --release

clean:
	cd src-tauri && cargo clean
	rm -rf frontend/dist frontend/node_modules
