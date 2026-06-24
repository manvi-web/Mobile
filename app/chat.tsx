import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ChatMessage from '../components/ChatMessage';
import LaunchConfirmCard from '../components/LaunchConfirmCard';
import TypingIndicator from '../components/TypingIndicator';
import WelcomeScreen from '../components/WelcomeScreen';

type Sender = 'user' | 'assistant' | 'system';

type Message = {
  id: string;
  role: Sender;
  content: string;
  timestamp: Date;
  streaming?: boolean;
  intent?: string;
  beta?: boolean;
  payload?: any;
  schema?: any;
  cost?: any;
};

type HistoryItem = {
  role: 'user' | 'assistant';
  content: string;
};

const BASE_URL = 'https://numen.clovertex.net';
const STREAM_URL = `${BASE_URL}/numenAgentStream`;
const LAUNCH_URL = `${BASE_URL}/launchApplication`;
const RESOURCES_URL = `${BASE_URL}/renderApplicationSessions`;

const HEADER_BG = '#1D52B8';
const SCREEN_BG = '#F0FAFF';

function extractLaunchPayload(rawText: string): {
  cleanText: string;
  payload: any | null;
} {
  if (!rawText) return { cleanText: rawText, payload: null };

  const match = rawText.match(/<launch-payload>([\s\S]*?)<\/launch-payload>/i);
  if (!match) return { cleanText: rawText, payload: null };

  const jsonString = match[1]?.trim();
  const cleanText = rawText
    .replace(/<launch-payload>[\s\S]*?<\/launch-payload>/i, '')
    .trim();

  if (!jsonString) return { cleanText, payload: null };

  try {
    return { cleanText, payload: JSON.parse(jsonString) };
  } catch {
    return { cleanText: rawText, payload: null };
  }
}

function extractBackendMessage(raw: string): string {
  if (!raw) return 'Empty response from backend.';

  try {
    const parsed = JSON.parse(raw);

    if (typeof parsed === 'string') return parsed;
    if (parsed?.message) return String(parsed.message);
    if (parsed?.detail) return String(parsed.detail);
    if (parsed?.error) return String(parsed.error);

    if (parsed?.status && typeof parsed.status === 'string') {
      return `🚀 Launch initiated successfully

Stack ID:
${parsed.status}

You can monitor progress in the Instances page.`;
    }

    return JSON.stringify(parsed, null, 2);
  } catch {
    return raw;
  }
}

export default function ChatScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    isSignedIn?: string;
    userName?: string;
    userEmail?: string;
    userToken?: string;
    userRole?: string;
    userId?: string;
    preset?: string;
  }>();

  const listRef = useRef<FlatList<Message>>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const streamMsgIdRef = useRef<string | null>(null);
  const sseBufferRef = useRef('');
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const presetSentRef = useRef(false);

  const isSignedIn = params.isSignedIn === 'true' || params.isSignedIn === '1';

  const signedInUserName =
    typeof params.userName === 'string' && params.userName.trim()
      ? params.userName.trim()
      : 'User';

  const signedInUserEmail =
    typeof params.userEmail === 'string' && params.userEmail.trim()
      ? params.userEmail.trim()
      : 'user@numen.local';

  const userToken =
    typeof params.userToken === 'string' && params.userToken.trim()
      ? params.userToken.trim()
      : '';

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);
  const [llmOnline, setLlmOnline] = useState<boolean | null>(null);
  const [activeInstanceCount, setActiveInstanceCount] = useState(0);

  useEffect(() => {
    if (!isSignedIn) {
      setLlmOnline(false);
      return;
    }

    setLlmOnline(null);
    fetchResources();

    return () => {
      xhrRef.current?.abort();

      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [isSignedIn, signedInUserEmail, userToken]);

  useEffect(() => {
    const t = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 100);

    return () => clearTimeout(t);
  }, [messages, loading, isLaunching]);

  const activePayloadMessage = useMemo(() => {
    const reversed = [...messages].reverse();
    return reversed.find((m) => m.role === 'assistant' && m.payload);
  }, [messages]);

  const resetToWelcome = () => {
    xhrRef.current?.abort();
    streamMsgIdRef.current = null;
    sseBufferRef.current = '';

    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }

    setMessages([]);
    setInput('');
    setLoading(false);
    setIsLaunching(false);
  };

  const handleBackPress = () => {
    if (messages.length > 0 || loading || isLaunching) {
      resetToWelcome();
      return;
    }

    router.back();
  };

  const handleRefreshPress = async () => {
    resetToWelcome();

    if (isSignedIn) {
      setLlmOnline(null);
      await fetchResources();
      setLlmOnline(true);
    }
  };

  const buildHistory = (): HistoryItem[] => {
    return messages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.content,
      }));
  };

  const extractStackName = (raw: string) => {
    const match = raw.match(/stack\/([^/]+)/);
    return match?.[1] || '';
  };

  const flattenResources = (data: any) => {
    const groups = data?.data || data || {};

    return [
      ...(groups.Inprogress || []),
      ...(groups.Provisioning || []),
      ...(groups.Running || []),
      ...(groups.Stopped || []),
      ...(groups.Failed || []),
      ...(groups.FailedStacks || []),
      ...(groups.Terminated || []),
    ];
  };

  const fetchResources = async () => {
    try {
      const url =
        `${RESOURCES_URL}?username=` +
        encodeURIComponent(signedInUserEmail) +
        `&token=`;

      const res = await fetch(url, {
        headers: userToken
          ? {
              Authorization: `Bearer ${userToken}`,
            }
          : {},
      });

      const json = await res.json();
      const all = flattenResources(json);

      const active = all.filter((x: any) => {
        const status = String(
          x.StackStatus || x.status || x.Status || ''
        ).toLowerCase();

        return (
          status.includes('create_in_progress') ||
          status.includes('create_complete') ||
          status.includes('update_in_progress') ||
          status.includes('running')
        );
      });

      setActiveInstanceCount(active.length);

      return { json, all };
    } catch (err) {
      console.log('fetchResources error', err);
      return { json: null, all: [] };
    }
  };

  const appendAssistantMessage = (content: string, extra?: Partial<Message>) => {
    setMessages((prev) => [
      ...prev,
      {
        id: `assistant-${Date.now()}-${Math.random()}`,
        role: 'assistant',
        content,
        timestamp: new Date(),
        ...extra,
      },
    ]);
  };

  const appendSystemMessage = (content: string) => {
    setMessages((prev) => [
      ...prev,
      {
        id: `system-${Date.now()}-${Math.random()}`,
        role: 'system',
        content,
        timestamp: new Date(),
      },
    ]);
  };

  const startAssistantStream = () => {
    const id = `stream-${Date.now()}`;
    streamMsgIdRef.current = id;

    setMessages((prev) => [
      ...prev,
      {
        id,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
        streaming: true,
      },
    ]);
  };

  const updateAssistantStreamText = (chunk: string) => {
    const id = streamMsgIdRef.current;
    if (!id || !chunk) return;

    setMessages((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, content: `${m.content}${chunk}` } : m
      )
    );
  };

  const attachPayloadToCurrentStream = (
    payload: any,
    schema?: any,
    cost?: any,
    text?: string
  ) => {
    const id = streamMsgIdRef.current;
    if (!id) return;

    const extracted = extractLaunchPayload(text || '');
    const finalPayload = extracted.payload ?? payload;

    setMessages((prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              content:
                m.content?.trim() &&
                m.content.length >= (extracted.cleanText || '').length
                  ? m.content
                  : extracted.cleanText || m.content,
              payload: finalPayload ?? m.payload ?? null,
              schema: schema ?? m.schema ?? null,
              cost: cost ?? m.cost ?? null,
            }
          : m
      )
    );
  };

  const finalizeAssistantStream = (
    finalText?: string,
    extra?: Partial<Message>
  ) => {
    const id = streamMsgIdRef.current;
    if (!id) return;

    const extracted = extractLaunchPayload(finalText?.trim() || '');

    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;

        const existingContent = m.content?.trim() || '';
        const finalContent = extracted.cleanText?.trim() || '';

        const keepContent =
          existingContent && existingContent.length >= finalContent.length
            ? existingContent
            : finalContent || existingContent;

        return {
          ...m,
          id: `assistant-${Date.now()}`,
          content: keepContent,
          streaming: false,
          payload: extracted.payload ?? extra?.payload ?? m.payload,
          schema: extra?.schema ?? m.schema,
          cost: extra?.cost ?? m.cost,
          ...extra,
        };
      })
    );

    streamMsgIdRef.current = null;
  };

  const attachPayloadToLatestAssistant = (
    payload: any,
    schema?: any,
    cost?: any,
    text?: string
  ) => {
    const extracted = extractLaunchPayload(text || '');
    const finalPayload = extracted.payload ?? payload;

    let attached = false;

    setMessages((prev) => {
      if (prev.length === 0) return prev;

      const copy = [...prev];

      for (let i = copy.length - 1; i >= 0; i--) {
        if (copy[i].role === 'assistant') {
          copy[i] = {
            ...copy[i],
            content: extracted.cleanText || copy[i].content,
            payload: finalPayload ?? copy[i].payload ?? null,
            schema: schema ?? copy[i].schema ?? null,
            cost: cost ?? copy[i].cost ?? null,
            streaming: false,
          };
          attached = true;
          break;
        }
      }

      return copy;
    });

    if (!attached) {
      appendAssistantMessage(
        extracted.cleanText || 'Please review the configuration below.',
        {
          payload: finalPayload,
          schema,
          cost,
        }
      );
    }
  };

  const processEvent = (event: any) => {
    if (!event) return;

    if (event.type === 'text') {
      if (!streamMsgIdRef.current) startAssistantStream();
      updateAssistantStreamText(event.text || '');
      return;
    }

    if (event.type === 'payload') {
      if (streamMsgIdRef.current) {
        attachPayloadToCurrentStream(
          event.payload,
          event.schema ?? null,
          event.cost ?? null,
          event.cleanText || undefined
        );
      } else {
        attachPayloadToLatestAssistant(
          event.payload,
          event.schema ?? null,
          event.cost ?? null,
          event.cleanText || undefined
        );
      }
      return;
    }

    if (event.type === 'action_result') {
      const extracted = extractLaunchPayload(event.cleanText || '');

      if (streamMsgIdRef.current) {
        finalizeAssistantStream(extracted.cleanText || undefined, {
          payload: extracted.payload ?? undefined,
        });
      } else if (extracted.payload) {
        attachPayloadToLatestAssistant(
          extracted.payload,
          null,
          null,
          extracted.cleanText
        );
      } else if (event.resultMessage) {
        const extractedResult = extractLaunchPayload(event.resultMessage);
        appendAssistantMessage(
          extractedResult.cleanText || event.resultMessage,
          {
            payload: extractedResult.payload ?? undefined,
          }
        );
      }
      return;
    }

    if (event.type === 'done') {
      if (streamMsgIdRef.current) {
        finalizeAssistantStream(event.sanitized || undefined);
      }

      setLlmOnline(true);
      setLoading(false);
      return;
    }

    if (event.type === 'error') {
      appendSystemMessage(event.message || 'Something went wrong.');
      streamMsgIdRef.current = null;
      setLlmOnline(false);
      setLoading(false);
      return;
    }

    if (event.action === 'launch_confirm' && event.payload) {
      if (streamMsgIdRef.current) {
        attachPayloadToCurrentStream(
          event.payload,
          event.schema ?? null,
          event.cost ?? null,
          event.cleanText || 'Please review the configuration below.'
        );
      } else {
        attachPayloadToLatestAssistant(
          event.payload,
          event.schema ?? null,
          event.cost ?? null,
          event.cleanText || 'Please review the configuration below.'
        );
      }
    }
  };

  const processSseBlock = (block: string) => {
    const lines = block.split('\n');
    const dataLines: string[] = [];

    for (const line of lines) {
      const trimmed = line.trim();

      if (trimmed.startsWith('data: ')) {
        dataLines.push(trimmed.slice(6));
      }
    }

    if (!dataLines.length) return;

    const raw = dataLines.join('\n');

    try {
      const parsed = JSON.parse(raw);
      processEvent(parsed);
    } catch {
      // ignore partial / non-json event
    }
  };

  const processSseText = (responseText: string) => {
    sseBufferRef.current += responseText;

    const parts = sseBufferRef.current.split('\n\n');
    sseBufferRef.current = parts.pop() || '';

    for (const block of parts) {
      processSseBlock(block);
    }
  };

  const flushSseBuffer = () => {
    const remaining = sseBufferRef.current.trim();

    if (remaining) {
      processSseBlock(remaining);
      sseBufferRef.current = '';
    }
  };

  const sendMessage = (preset?: string, currentPayload?: any) => {
    if (!isSignedIn) {
      appendSystemMessage('Please sign in to use the AI Assistant.');
      return;
    }

    const text = (preset ?? input).trim();
    if (!text || loading || isLaunching) return;

    xhrRef.current?.abort();
    streamMsgIdRef.current = null;
    sseBufferRef.current = '';

    setMessages((prev) => [
      ...prev,
      {
        id: `user-${Date.now()}`,
        role: 'user',
        content: text,
        timestamp: new Date(),
      },
    ]);

    setInput('');
    setLoading(true);
    setLlmOnline(true);

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;

    xhr.open('POST', STREAM_URL, true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('Accept', 'text/event-stream');

    if (userToken) {
      xhr.setRequestHeader('Authorization', `Bearer ${userToken}`);
    }

    let seenLength = 0;

    xhr.onprogress = () => {
      const fresh = xhr.responseText.slice(seenLength);
      seenLength = xhr.responseText.length;
      processSseText(fresh);
    };

    xhr.onreadystatechange = () => {
      if (xhr.readyState === 4) {
        flushSseBuffer();

        if (xhr.status >= 200 && xhr.status < 300) {
          setLlmOnline(true);

          if (streamMsgIdRef.current) {
            finalizeAssistantStream();
          }

          setLoading(false);
        } else {
          setLlmOnline(false);

          let errMsg = 'Server error. Please try again later.';
          const raw = xhr.responseText || '';

          if (raw.includes('WinError') || raw.includes('No such file')) {
            errMsg = 'Backend configuration error. Please contact admin.';
          } else if (raw) {
            errMsg = extractBackendMessage(raw);
          }

          appendSystemMessage(errMsg);
          setLoading(false);
          streamMsgIdRef.current = null;
        }
      }
    };

    xhr.onerror = () => {
      setLlmOnline(false);
      appendSystemMessage('Cannot reach backend server. Make sure backend is running.');
      setLoading(false);
      streamMsgIdRef.current = null;
    };

    xhr.onabort = () => {
      setLoading(false);
      streamMsgIdRef.current = null;
    };

    xhr.send(
      JSON.stringify({
        message: text,
        query: text,
        prompt: text,
        email: signedInUserEmail,
        username: signedInUserEmail,
        token: userToken,
        history: buildHistory(),
        current_payload: currentPayload ?? null,
        source: 'mobile',
        platform: 'react-native',
        assistant: 'numen',
        user: {
          name: signedInUserName,
          email: signedInUserEmail,
        },
      })
    );
  };

  const launchCurrentConfig = async (payload: Record<string, any>) => {
    if (!isSignedIn) {
      appendAssistantMessage('Please sign in to launch applications.', {
        intent: 'error',
      });
      return;
    }

    try {
      setIsLaunching(true);

      const response = await fetch(LAUNCH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(userToken
            ? {
                Authorization: `Bearer ${userToken}`,
              }
            : {}),
        },
        body: JSON.stringify({
          ...payload,
          email: payload.email || signedInUserEmail,
        }),
      });

      const rawText = await response.text();
      const backendMessage = extractBackendMessage(rawText);
      const stackName = extractStackName(rawText);

      if (!response.ok) {
        appendAssistantMessage(
          backendMessage || `Launch failed with status ${response.status}.`,
          {
            intent: 'error',
          }
        );
        setLlmOnline(false);
        return;
      }

      setLlmOnline(true);

      appendAssistantMessage(
        `${backendMessage}

Status: Provisioning...`,
        { intent: 'launch' }
      );

      setMessages((prev) =>
        prev.map((m) =>
          m.role === 'assistant' && m.payload
            ? { ...m, payload: null, schema: null, cost: null }
            : m
        )
      );

      await fetchResources();

      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
      }

      pollTimerRef.current = setInterval(async () => {
        const { all } = await fetchResources();

        const matched = all.find((item: any) => {
          const name =
            item.StackName ||
            item.stackName ||
            item.name ||
            item.StackId ||
            item.stackId ||
            '';

          return stackName && String(name).includes(stackName);
        });

        if (!matched) return;

        const status = String(
          matched.StackStatus || matched.status || matched.Status || ''
        ).toLowerCase();

        if (status.includes('create_complete') || status.includes('running')) {
          clearInterval(pollTimerRef.current!);
          pollTimerRef.current = null;

          appendAssistantMessage(
            `✅ Resource is now running

${matched.StackName || matched.stackName || stackName}

You can connect/open it from the company dashboard.`,
            { intent: 'launch' }
          );
        }

        if (status.includes('failed')) {
          clearInterval(pollTimerRef.current!);
          pollTimerRef.current = null;

          appendAssistantMessage(
            `❌ Launch failed

${matched.StackName || matched.stackName || stackName}`,
            { intent: 'error' }
          );
        }
      }, 7000);
    } catch (error: any) {
      setLlmOnline(false);
      appendAssistantMessage(
        error?.message || 'Failed to launch the configuration.',
        {
          intent: 'error',
        }
      );
    } finally {
      setIsLaunching(false);
    }
  };

  const handlePayloadChange = (
    messageId: string,
    updatedPayload: Record<string, any>
  ) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, payload: updatedPayload } : m
      )
    );
  };

  const handleCardConfirm = async (
    _messageId: string,
    payload: Record<string, any>
  ) => {
    await launchCurrentConfig(payload);
  };

  const handleCardCancel = (messageId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? { ...m, payload: null, schema: null, cost: null }
          : m
      )
    );

    appendAssistantMessage('Configuration cleared. What would you like to do next?');
  };

  const renderWelcome = () => (
    <WelcomeScreen
      userName={signedInUserName}
      onChip={(text: string) => sendMessage(text)}
      recentApps={[]}
      dark={false}
    />
  );

  const renderSignedOutState = () => (
    <View style={styles.lockWrap}>
      <View style={styles.lockCard}>
        <Ionicons name="lock-closed-outline" size={30} color="#004264" />
        <Text style={styles.lockTitle}>Sign in required</Text>
        <Text style={styles.lockText}>
          Please sign in on the mobile app to access the Numen AI Assistant.
        </Text>
        <TouchableOpacity
          style={styles.lockBtn}
          onPress={() => router.back()}
          activeOpacity={0.85}
        >
          <Text style={styles.lockBtnText}>Go back</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // Auto-send a forwarded preset (e.g. a "Launch X" tap from the Catalog/Assistant),
  // exactly once per mount.
  useEffect(() => {
    if (!isSignedIn) return;
    const preset = typeof params.preset === 'string' ? params.preset.trim() : '';
    if (preset && !presetSentRef.current) {
      presetSentRef.current = true;
      sendMessage(preset);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn, params.preset]);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="light-content" backgroundColor={HEADER_BG} />

      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBackPress} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>

          <View style={styles.assistantHeaderBlock}>
            <View style={styles.assistantAvatar}>
              <Image
                source={require('../assets/images/clovertexFlower.png')}
                style={styles.assistantAvatarLogo}
                resizeMode="cover"
              />
            </View>

            <View style={styles.assistantTitleBlock}>
              <Text
  style={styles.assistantTitle}
  numberOfLines={1}
>
  Clovertex Numen Assistant
</Text>
              <Text style={styles.assistantSubTitle} numberOfLines={2}>
                $18,000 remaining · $18,000 total budget · {activeInstanceCount} active instance{activeInstanceCount === 1 ? '' : 's'}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <View style={styles.onlinePill}>
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor:
                      llmOnline === false ? '#EF4444' : '#22C55E',
                  },
                ]}
              />
              <Text style={styles.onlineText}>
                {llmOnline === false ? 'Offline' : 'Online'}
              </Text>
            </View>

            <TouchableOpacity
              onPress={handleRefreshPress}
              style={styles.powerBtn}
              activeOpacity={0.85}
            >
              <Ionicons name="refresh-outline" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.content}>
          {!isSignedIn ? (
            renderSignedOutState()
          ) : messages.length === 0 && !loading ? (
            renderWelcome()
          ) : (
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(item) => item.id}
              scrollEnabled
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={styles.listContent}
              onContentSizeChange={() => {
                listRef.current?.scrollToEnd({ animated: true });
              }}
              renderItem={({ item, index }) => {
                const isEmptyAssistant =
                  item.role === 'assistant' &&
                  !item.content?.trim() &&
                  !item.payload;

                if (isEmptyAssistant) return null;

                return (
                  <View>
                    <ChatMessage
                      role={item.role === 'system' ? 'assistant' : item.role}
                      content={item.content}
                      intent={item.intent as any}
                      beta={item.beta}
                      grouped={
                        index > 0 && messages[index - 1]?.role === item.role
                      }
                      timestamp={item.timestamp}
                      streaming={item.streaming}
                      onOptionPress={(text) => sendMessage(text)}
                    />

                    {item.role === 'assistant' && item.payload ? (
                      <View style={styles.launchCardWithLogoRow}>
                        <View style={styles.launchCardLogoWrap}>
                          <View style={styles.launchCardLogoCircle}>
                            <Image
                              source={require('../assets/images/clovertexFlower.png')}
                              style={styles.launchCardLogo}
                              resizeMode="cover"
                            />
                          </View>
                        </View>

                        <View style={styles.launchCardWrap}>
                          <LaunchConfirmCard
                            payload={item.payload}
                            schema={item.schema}
                            cost={item.cost}
                            onPayloadChange={(updated) =>
                              handlePayloadChange(item.id, updated)
                            }
                            onConfirm={() =>
                              handleCardConfirm(item.id, item.payload)
                            }
                            onCancel={() => handleCardCancel(item.id)}
                          />
                        </View>
                      </View>
                    ) : null}
                  </View>
                );
              }}
            />
          )}

          {(loading || isLaunching) &&
          !messages.some((m) => m.streaming && m.content?.trim()) ? (
            <TypingIndicator />
          ) : null}
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.inputRow}>
            <TextInput
              value={input}
              onChangeText={setInput}
              style={[styles.input, !isSignedIn && styles.inputDisabled]}
              placeholder={
                !isSignedIn
                  ? 'Sign in to use Numen AI Assistant'
                  : activePayloadMessage?.payload
                    ? 'Change instance, add volume, adjust timeout...'
                    : 'e.g. Launch a RELION cluster with 4 nodes...'
              }
              placeholderTextColor="#94A3B8"
              editable={isSignedIn && !loading && !isLaunching}
              onSubmitEditing={() => sendMessage()}
              returnKeyType="send"
            />

            <TouchableOpacity
              style={[
                styles.sendBtn,
                (!input.trim() || loading || isLaunching || !isSignedIn) &&
                  styles.sendBtnDisabled,
              ]}
              onPress={() => sendMessage()}
              disabled={!input.trim() || loading || isLaunching || !isSignedIn}
            >
              <Ionicons name="send" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: SCREEN_BG },

  header: {
    backgroundColor: HEADER_BG,
    height: 88,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },

  backBtn: {
    width: 30,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },

  assistantHeaderBlock: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 4,
  },

  assistantAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },

  assistantAvatarLogo: {
    width: 42,
    height: 42,
  },

  assistantTitleBlock: {
    flex: 1,
    marginRight: 8,
  },

     assistantTitle: {
  fontSize: 14,
  lineHeight: 17,
  fontWeight: '800',
  color: '#FFFFFF',
},
  

  assistantSubTitle: {
    marginTop: 2,
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '700',
    color: '#D8F3FF',
  },

  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },

  onlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 18,
  },

  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 5,
  },

  onlineText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },

  powerBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  content: { flex: 1 },

  listContent: {
    paddingTop: 18,
    paddingBottom: 120,
    flexGrow: 1,
  },

  lockWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },

  lockCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
  },

  lockTitle: {
    marginTop: 12,
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },

  lockText: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 20,
    color: '#64748B',
    textAlign: 'center',
  },

  lockBtn: {
    marginTop: 16,
    backgroundColor: '#1E63E9',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
  },

  lockBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },

  input: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#0F172A',
    fontSize: 14,
  },

  inputDisabled: {
    opacity: 0.7,
  },

  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#7EA3B7',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },

  sendBtnDisabled: { opacity: 0.55 },

  launchCardWithLogoRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 14,
    marginBottom: 10,
  },

  launchCardLogoWrap: {
    width: 32,
    marginRight: 8,
    paddingBottom: 18,
  },

  launchCardLogoCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D7E5F2',
    justifyContent: 'center',
    alignItems: 'center',
  },

  launchCardLogo: {
    width: 28,
    height: 28,
  },

  launchCardWrap: {
    flex: 1,
  },
});