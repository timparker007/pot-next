import { fetch, Body } from '@tauri-apps/api/http';
import { Language } from './info';
import { defaultRequestArguments } from './Config';

// Local OpenAI-compatible server (e.g. llama.cpp serve / HY-MT3).
// Unlike the openai service, the request path is used as-is: local servers
// usually listen on plain http and already expose the full completion path.
export async function translate(text, from, to, options) {
    const { config, setResult, detect } = options;

    let { requestPath, model, apiKey, stream, promptList, requestArguments } = config;

    if (!/^https?:\/\/.+/.test(requestPath)) {
        requestPath = `http://${requestPath}`;
    }
    const apiUrl = new URL(requestPath);

    // 兼容旧版
    if (promptList === undefined) {
        promptList = [
            {
                role: 'system',
                content:
                    'You are a professional translation engine. Translate the text into fluent, natural $to. Output only the translated text, never explain or interpret it.',
            },
            { role: 'user', content: `$text` },
        ];
    }

    promptList = promptList.map((item) => {
        return {
            ...item,
            content: item.content
                .replaceAll('$text', text)
                .replaceAll('$from', from)
                .replaceAll('$to', to)
                .replaceAll('$detect', Language[detect]),
        };
    });

    const headers = {
        'Content-Type': 'application/json',
    };
    if (apiKey) {
        headers.Authorization = `Bearer ${apiKey}`;
    }

    let body;
    try {
        body = {
            ...JSON.parse(requestArguments ?? defaultRequestArguments),
            stream: stream,
            messages: promptList,
        };
    } catch (e) {
        throw `Invalid Request Arguments: ${e.toString()}`;
    }
    if (model) {
        body['model'] = model;
    }

    if (stream) {
        let res;
        try {
            res = await window.fetch(apiUrl.href, {
                method: 'POST',
                headers: headers,
                body: JSON.stringify(body),
            });
        } catch (e) {
            throw `Cannot connect to local server at ${apiUrl.href}\n${e.toString()}`;
        }
        if (!res.ok) {
            throw `Http Request Error\nHttp Status: ${res.status}`;
        }
        let target = '';
        const reader = res.body.getReader();
        try {
            let temp = '';
            while (true) {
                const { done, value } = await reader.read();
                if (done) {
                    setResult(target.trim());
                    return target.trim();
                }
                const str = new TextDecoder().decode(value);
                let datas = str.split('data:');
                for (let data of datas) {
                    if (data.trim() !== '' && data.trim() !== '[DONE]') {
                        try {
                            const chunk = temp !== '' ? temp + data.trim() : data.trim();
                            let result = JSON.parse(chunk);
                            if (result.choices[0].delta.content) {
                                target += result.choices[0].delta.content;
                                if (setResult) {
                                    setResult(target + '_');
                                } else {
                                    return '[STREAM]';
                                }
                            }
                            temp = '';
                        } catch {
                            temp = data.trim();
                        }
                    }
                }
            }
        } finally {
            reader.releaseLock();
        }
    } else {
        let res;
        try {
            res = await fetch(apiUrl.href, {
                method: 'POST',
                headers: headers,
                body: Body.json(body),
            });
        } catch (e) {
            throw `Cannot connect to local server at ${apiUrl.href}\n${e.toString()}`;
        }
        if (!res.ok) {
            throw `Http Request Error\nHttp Status: ${res.status}\n${JSON.stringify(res.data)}`;
        }
        let result = res.data;
        const { choices } = result;
        if (choices) {
            let target = choices[0].message.content.trim();
            if (target) {
                if (target.startsWith('"')) {
                    target = target.slice(1);
                }
                if (target.endsWith('"')) {
                    target = target.slice(0, -1);
                }
                return target.trim();
            } else {
                throw JSON.stringify(choices);
            }
        } else {
            throw JSON.stringify(result);
        }
    }
}

export * from './Config';
export * from './info';
