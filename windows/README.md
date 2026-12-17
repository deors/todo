# Windows

Rust and native Windows controls with SQLite.

[Implementation specification](https://github.com/deors/todo/issues/3)

## Build and smoke test

Use Windows x64, stable Rust (MSVC, 1.83 or newer), Visual Studio C++ Build Tools and the Windows SDK. Run from windows/ in PowerShell.

    cargo build --locked
    cargo test --locked
    cargo run --locked

The debug executable opens a native empty-state dialog. The smoke test checks its UTF-16 title buffer.
