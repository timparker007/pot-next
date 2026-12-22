import { Input, Button, Switch, Textarea, Card, CardBody } from '@nextui-org/react';
import { MdDeleteOutline } from 'react-icons/md';
import toast, { Toaster } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';

import { useConfig } from '../../../hooks/useConfig';
import { useToastStyle } from '../../../hooks';
import { translate } from './index';
import { Language } from './index';
import { INSTANCE_NAME_CONFIG_KEY } from '../../../utils/service_instance';

// Official recommended sampling parameters for Hy-MT3 (reduces repetition and off-topic output).
export const defaultRequestArguments = JSON.stringify({
    temperature: 0.7,
    top_p: 0.6,
    top_k: 20,
    repetition_penalty: 1.05,
});

// Hy-MT3 has no default system prompt: all instructions must live in the user message.
// This is the official Default Translation template, with $to / $text filled by index.jsx.
export const defaultConfig = {
    requestPath: 'http://localhost:9931/v1/chat/completions',
    model: '',
    apiKey: '',
    stream: false,
    promptList: [
        {
            role: 'user',
            content: '将以下文本翻译为 $to，注意只需要输出翻译后的结果，不要额外解释：\n\n$text',
        },
    ],
    requestArguments: defaultRequestArguments,
};

export function Config(props) {
    const { instanceKey, updateServiceList, onClose } = props;
    const { t } = useTranslation();
    const [localConfig, setLocalConfig] = useConfig(
        instanceKey,
        {
            [INSTANCE_NAME_CONFIG_KEY]: t('services.translate.local_llm.title'),
            ...defaultConfig,
        },
        { sync: false }
    );

    const [isLoading, setIsLoading] = useState(false);
    const toastStyle = useToastStyle();

    return (
        localConfig !== null && (
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    setIsLoading(true);
                    translate('hello', Language.auto, Language.zh_cn, { config: localConfig }).then(
                        () => {
                            setIsLoading(false);
                            setLocalConfig(localConfig, true);
                            updateServiceList(instanceKey);
                            onClose();
                        },
                        (e) => {
                            setIsLoading(false);
                            toast.error(t('config.service.test_failed') + e.toString(), { style: toastStyle });
                        }
                    );
                }}
            >
                <Toaster />
                <Card
                    isBlurred
                    className='border-none bg-primary/10 dark:bg-primary/5'
                    shadow='sm'
                >
                    <CardBody>
                        <p className='text-[12px]'>{t('services.translate.local_llm.hint')}</p>
                    </CardBody>
                </Card>
                <br />
                <div className='config-item'>
                    <Input
                        label={t('services.instance_name')}
                        labelPlacement='outside-left'
                        value={localConfig[INSTANCE_NAME_CONFIG_KEY]}
                        variant='bordered'
                        classNames={{
                            base: 'justify-between',
                            label: 'text-[length:--nextui-font-size-medium]',
                            mainWrapper: 'max-w-[50%]',
                        }}
                        onValueChange={(value) => {
                            setLocalConfig({ ...localConfig, [INSTANCE_NAME_CONFIG_KEY]: value });
                        }}
                    />
                </div>
                <div className='config-item'>
                    <Input
                        label={t('services.translate.local_llm.request_path')}
                        labelPlacement='outside-left'
                        value={localConfig['requestPath']}
                        variant='bordered'
                        classNames={{
                            base: 'justify-between',
                            label: 'text-[length:--nextui-font-size-medium]',
                            mainWrapper: 'max-w-[50%]',
                        }}
                        onValueChange={(value) => {
                            setLocalConfig({ ...localConfig, requestPath: value });
                        }}
                    />
                </div>
                <div className='config-item'>
                    <Input
                        label={t('services.translate.local_llm.api_key')}
                        labelPlacement='outside-left'
                        type='password'
                        value={localConfig['apiKey']}
                        variant='bordered'
                        classNames={{
                            base: 'justify-between',
                            label: 'text-[length:--nextui-font-size-medium]',
                            mainWrapper: 'max-w-[50%]',
                        }}
                        onValueChange={(value) => {
                            setLocalConfig({ ...localConfig, apiKey: value });
                        }}
                    />
                </div>
                <div className='config-item'>
                    <Input
                        label={t('services.translate.local_llm.model')}
                        labelPlacement='outside-left'
                        value={localConfig['model']}
                        variant='bordered'
                        classNames={{
                            base: 'justify-between',
                            label: 'text-[length:--nextui-font-size-medium]',
                            mainWrapper: 'max-w-[50%]',
                        }}
                        onValueChange={(value) => {
                            setLocalConfig({ ...localConfig, model: value });
                        }}
                    />
                </div>
                <div className='config-item'>
                    <Switch
                        isSelected={localConfig['stream']}
                        onValueChange={(value) => {
                            setLocalConfig({ ...localConfig, stream: value });
                        }}
                        classNames={{
                            base: 'flex flex-row-reverse justify-between w-full max-w-full',
                        }}
                    >
                        {t('services.translate.local_llm.stream')}
                    </Switch>
                </div>
                <h3 className='my-auto'>Prompt List</h3>
                <p className='text-[10px] text-default-700'>
                    {t('services.translate.local_llm.prompt_description')}
                </p>
                <div className='bg-content2 rounded-[10px] p-3'>
                    {localConfig.promptList &&
                        localConfig.promptList.map((prompt, index) => {
                            return (
                                <div
                                    className='config-item'
                                    key={index}
                                >
                                    <Textarea
                                        label={prompt.role}
                                        labelPlacement='outside'
                                        variant='faded'
                                        value={prompt.content}
                                        placeholder={`Input Some ${prompt.role} Prompt`}
                                        onValueChange={(value) => {
                                            setLocalConfig({
                                                ...localConfig,
                                                promptList: localConfig.promptList.map((p, i) => {
                                                    if (i === index) {
                                                        return {
                                                            role: i === 0 ? 'system' : index % 2 !== 0 ? 'user' : 'assistant',
                                                            content: value,
                                                        };
                                                    }
                                                    return p;
                                                }),
                                            });
                                        }}
                                    />
                                    <Button
                                        isIconOnly
                                        color='danger'
                                        className='my-auto mx-1'
                                        variant='flat'
                                        onPress={() => {
                                            setLocalConfig({
                                                ...localConfig,
                                                promptList: localConfig.promptList.filter((_, i) => i !== index),
                                            });
                                        }}
                                    >
                                        <MdDeleteOutline className='text-[18px]' />
                                    </Button>
                                </div>
                            );
                        })}
                    <Button
                        fullWidth
                        onPress={() => {
                            setLocalConfig({
                                ...localConfig,
                                promptList: [
                                    ...localConfig.promptList,
                                    {
                                        role:
                                            localConfig.promptList.length === 0
                                                ? 'system'
                                                : localConfig.promptList.length % 2 === 0
                                                  ? 'assistant'
                                                  : 'user',
                                        content: '',
                                    },
                                ],
                            });
                        }}
                    >
                        {t('services.translate.local_llm.add')}
                    </Button>
                </div>
                <br />
                <h3 className='my-auto'>Request Arguments</h3>
                <div className='config-item'>
                    <Textarea
                        label=''
                        labelPlacement='outside'
                        variant='faded'
                        value={localConfig['requestArguments']}
                        placeholder={`Input API Request Arguments`}
                        onValueChange={(value) => {
                            setLocalConfig({ ...localConfig, requestArguments: value });
                        }}
                    />
                </div>
                <br />
                <Button
                    type='submit'
                    isLoading={isLoading}
                    fullWidth
                    color='primary'
                >
                    {t('common.save')}
                </Button>
            </form>
        )
    );
}
