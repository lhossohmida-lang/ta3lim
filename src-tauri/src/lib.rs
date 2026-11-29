//! Ta3lim desktop shell (Tauri 2). The UI is the same SvelteKit bundle as web/Android.
//! Native responsibilities: signed auto-updates, ta3lim:// deep links (OAuth return),
//! single instance, and OS-level screenshot protection (window `contentProtected`).

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // a second launch (e.g. from a ta3lim:// link) focuses the running window; the URL is
        // forwarded to the deep-link plugin which emits it to the web app (onOpenUrl)
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            #[cfg(desktop)]
            {
                use tauri_plugin_deep_link::DeepLinkExt;
                // registers ta3lim:// for the current user (no admin rights needed)
                let _ = app.deep_link().register_all();
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running the Ta3lim desktop app");
}
