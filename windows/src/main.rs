#![windows_subsystem = "windows"]

#[link(name = "user32")]
extern "system" {
    fn MessageBoxW(owner: isize, text: *const u16, title: *const u16, flags: u32) -> i32;
}

fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain([0]).collect()
}

fn main() {
    let title = wide("Todo");
    let message = wide("No tasks yet");
    // SAFETY: Both NUL-terminated buffers live until the modal dialog returns.
    let result = unsafe { MessageBoxW(0, message.as_ptr(), title.as_ptr(), 0) };
    if result == 0 {
        std::process::exit(1);
    }
}

#[test]
fn encodes_native_window_title() {
    assert_eq!(wide("Todo"), [84, 111, 100, 111, 0]);
}
