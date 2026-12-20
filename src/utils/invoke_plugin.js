import { appCacheDir, appConfigDir, join } from "@tauri-apps/api/path";
import { readBinaryFile, readTextFile } from "@tauri-apps/api/fs";
import { invoke } from "@tauri-apps/api/tauri";
import Database from "tauri-plugin-sql-api";
import { http } from "@tauri-apps/api";
import CryptoJS from "crypto-js";
import { osType } from "./env";

export async function invoke_plugin(pluginType, pluginName) {
    let configDir = await appConfigDir();
    let cacheDir = await appCacheDir();
    let pluginDir = await join(configDir, "plugins", pluginType, pluginName);
    let entryFile = await join(pluginDir, "main.js");
    let script = await readTextFile(entryFile);
    async function run(cmdName, args) {
        return await invoke("run_binary", {
            pluginType,
            pluginName,
            cmdName,
            args
        });
    }
    const utils = {
        tauriFetch: http.fetch,
        http,
        readBinaryFile,
        readTextFile,
        Database,
        CryptoJS,
        run,
        cacheDir, // String
        pluginDir, // String
        osType,// "Windows_NT", "Darwin", "Linux"
    }
    if (!['translate', 'recognize', 'tts', 'collection'].includes(pluginType)) {
        throw new Error('Invalid plugin type');
    }

    // The plugin script declares a function named after its type; appending the
    // identifier makes the factory return that function, preserving the old
    // `eval(script + pluginType)` contract without exposing this module's scope.
    // Note: do not enable strict mode here. Strict mode forbids `eval` and
    // `arguments` as parameter names, which would break the shadowing below
    // and make every plugin fail to load with a SyntaxError.
    const factory = new Function(
        'window',
        'document',
        'globalThis',
        'fetch',
        'XMLHttpRequest',
        'WebSocket',
        'eval',
        'Function',
        'utils',
        `${script}\nreturn ${pluginType};`
    );
    const blocker = undefined;
    return [
        factory(blocker, blocker, blocker, blocker, blocker, blocker, blocker, blocker, utils),
        utils
    ];
}