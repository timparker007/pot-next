use crate::config::{get, set};
use crate::window::*;
use log::{info, warn};
use std::io::Read;
use std::thread;
use tauri::api::notification;
use tiny_http::{Request, Response, Server};

const MAX_BODY_SIZE: u64 = 1024 * 1024;

pub fn start_server() {
    let port = match get("server_port") {
        Some(v) => v.as_i64().unwrap_or(60828),
        None => {
            set("server_port", 60828);
            60828
        }
    };
    let port = if (1..=65535).contains(&port) {
        port
    } else {
        warn!("Invalid server_port {port}, falling back to 60828");
        set("server_port", 60828);
        60828
    };
    let port = port as u16;

    thread::spawn(move || {
        let server = match Server::http(format!("127.0.0.1:{port}")) {
            Ok(v) => v,
            Err(e) => {
                let _ = notification::Notification::new("com.pot-app.desktop")
                    .title("Server start failed")
                    .body("Please change the server port and restart the application")
                    .show();
                warn!("Server start failed: {}", e);
                return;
            }
        };
        for request in server.incoming_requests() {
            http_handle(request, port);
        }
    });
}

fn header_value<'a>(request: &'a Request, name: &str) -> Option<&'a str> {
    request
        .headers()
        .iter()
        .find(|header| header.field.as_str().as_str().eq_ignore_ascii_case(name))
        .map(|header| header.value.as_str())
}

fn request_allowed(request: &Request, port: u16) -> bool {
    let host_ok = match header_value(request, "host") {
        Some(value) => value == format!("127.0.0.1:{port}") || value == format!("localhost:{port}"),
        None => false,
    };
    let origin_ok = match header_value(request, "origin") {
        Some(value) => {
            value == format!("http://127.0.0.1:{port}") || value == format!("http://localhost:{port}")
        }
        None => true,
    };
    host_ok && origin_ok
}

fn respond_error(request: Request, code: u16, body: &str) {
    let response = Response::from_string(body).with_status_code(code);
    if let Err(e) = request.respond(response) {
        warn!("Failed to send response: {}", e);
    }
}

fn http_handle(request: Request, port: u16) {
    let url = request.url().to_string();
    info!("Handle {}", url);

    if !request_allowed(&request, port) {
        warn!("Rejected request with unexpected Host/Origin: {}", url);
        respond_error(request, 403, "forbidden");
        return;
    }

    match url.as_str() {
        "/" | "/translate" => handle_translate(request),
        "/config" => handle_config(request),
        "/selection_translate" => handle_selection_translate(request),
        "/input_translate" => handle_input_translate(request),
        "/ocr_recognize" | "/ocr_recognize?screenshot=false" | "/ocr_recognize?screenshot=true" => {
            handle_ocr_recognize(request)
        }
        "/ocr_translate" | "/ocr_translate?screenshot=false" | "/ocr_translate?screenshot=true" => {
            handle_ocr_translate(request)
        }
        _ => {
            warn!("Unknown request url: {}", url);
            respond_error(request, 404, "not found");
        }
    }
}

fn handle_config(request: Request) {
    config_window();
    response_ok(request);
}

fn handle_translate(mut request: Request) {
    let mut content = String::new();
    let read_result = {
        let mut reader = request.as_reader().take(MAX_BODY_SIZE);
        reader.read_to_string(&mut content)
    };
    match read_result {
        Ok(_) => {
            text_translate(content);
            response_ok(request);
        }
        Err(e) => {
            warn!("Invalid request body: {}", e);
            respond_error(request, 400, "bad request");
        }
    }
}

fn handle_selection_translate(request: Request) {
    selection_translate();
    response_ok(request);
}

fn handle_input_translate(request: Request) {
    input_translate();
    response_ok(request);
}

fn handle_ocr_recognize(request: Request) {
    if request.url().ends_with("false") {
        recognize_window();
    } else {
        ocr_recognize();
    }
    response_ok(request);
}

fn handle_ocr_translate(request: Request) {
    if request.url().ends_with("false") {
        image_translate();
    } else {
        ocr_translate();
    }
    response_ok(request);
}

fn response_ok(request: Request) {
    if let Err(e) = request.respond(Response::from_string("ok")) {
        warn!("Failed to send response: {}", e);
    }
}
