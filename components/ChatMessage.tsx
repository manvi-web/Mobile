import React, { useMemo, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import LaunchConfirmCard from './LaunchConfirmCard';

type Intent =
  | 'launch'
  | 'recommend'
  | 'support'
  | 'history'
  | 'guide'
  | 'info'
  | 'error'
  | undefined;

type Props = {
  role: 'user' | 'assistant';
  content: string;
  intent?: Intent;
  beta?: boolean;
  grouped?: boolean;
  timestamp?: Date;
  streaming?: boolean;
  onOptionPress?: (text: string) => void;
  launchCard?: {
    payload: Record<string, any>;
    schema?: any;
    cost?: any;
    disabled?: boolean;
    onPayloadChange?: (updated: Record<string, any>) => void;
    onConfirm?: () => void;
    onCancel?: () => void;
  };
};

const COLLAPSE_LINES = 14;

function fmtTime(d?: Date) {
  return d
    ? d.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
}

function looksLikeRawJson(text: string) {
  const t = String(text || '').trim();

  if (!t) return false;

  return (
    t.startsWith('{') ||
    t.startsWith('[') ||
    t.includes('"applicationName"') ||
    t.includes('"clusterType"') ||
    t.includes('"nodes"') ||
    t.includes('"nodeGroups"') ||
    t.includes('"volumes"') ||
    t.includes('"idleTimeout"') ||
    t.includes('"dataSources"') ||
    t.includes('"databaseConfig"') ||
    t.includes('<launch-payload>') ||
    t.includes('</launch-payload>') ||
    t.includes('<action-payload>') ||
    t.includes('</action-payload>')
  );
}

function cleanupText(text: string) {
  const raw = String(text || '');

  const hasActionPayload =
    /<action-payload>[\s\S]*?<\/action-payload>/i.test(raw);

  const cleaned = raw
    .replace(/<launch-payload>[\s\S]*?<\/launch-payload>/gi, '')
    .replace(/<action-payload>[\s\S]*?<\/action-payload>/gi, '')
    .replace(/\r\n/g, '\n')
    .trim();

  if (!cleaned && hasActionPayload) {
    return '❌ Could not resolve the RDS DB identifier.\n\nPlease check the instance name.';
  }

  if (looksLikeRawJson(cleaned) && cleaned.length < 400) {
    return '';
  }

  return cleaned;
}

function renderInlineText(text: string, isUser: boolean, keyPrefix: string) {
  const parts = String(text)
    .split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g)
    .filter(Boolean);

  return parts.map((part, index) => {
    const isDoubleBold = /^\*\*[^*]+\*\*$/.test(part);
    const isSingleBold = /^\*[^*]+\*$/.test(part);
    const isCode = /^`[^`]+`$/.test(part);

    if (isDoubleBold || isSingleBold) {
      const remove = isDoubleBold ? 2 : 1;

      return (
        <Text
          key={`${keyPrefix}-${index}`}
          style={[
            styles.messageText,
            styles.boldText,
            isUser && styles.userText,
          ]}
        >
          {part.slice(remove, -remove)}
        </Text>
      );
    }

    if (isCode) {
      return (
        <Text
          key={`${keyPrefix}-${index}`}
          style={[styles.codeText, isUser && styles.userText]}
        >
          {part.slice(1, -1)}
        </Text>
      );
    }

    return (
      <Text
        key={`${keyPrefix}-${index}`}
        style={[styles.messageText, isUser && styles.userText]}
      >
        {part}
      </Text>
    );
  });
}

function MessageLine({
  line,
  index,
  isUser,
}: {
  line: string;
  index: number;
  isUser: boolean;
}) {
  const trimmed = line.trim();

  if (!trimmed) return <View style={styles.blankLine} />;

  const isBullet =
    trimmed.startsWith('• ') ||
    trimmed.startsWith('- ') ||
    trimmed.startsWith('* ');

  const isNumbered = /^\d+\.\s/.test(trimmed);

  const isHeading =
    !isUser &&
    trimmed.length < 90 &&
    (trimmed.endsWith(':') ||
      trimmed === trimmed.toUpperCase() ||
      /^(Launch|Stop|Start|Terminate|Tag|Monitor|Available|HPC|Windows|ML|Databases|BioNeMo|RELION|Check)/i.test(
        trimmed
      ));

  if (isBullet) {
    const bulletText = trimmed.slice(2);

    return (
      <View style={styles.bulletRow}>
        <Text
          style={[
            styles.messageText,
            styles.bulletDot,
            isUser && styles.userText,
          ]}
        >
          •
        </Text>

        <Text
          style={[
            styles.messageText,
            styles.flexText,
            isUser && styles.userText,
          ]}
        >
          {renderInlineText(bulletText, isUser, `bullet-${index}`)}
        </Text>
      </View>
    );
  }

  if (isNumbered) {
    const num = trimmed.match(/^(\d+)\./)?.[1] || '';
    const numberedText = trimmed.replace(/^\d+\.\s/, '');

    return (
      <View style={styles.bulletRow}>
        <Text
          style={[
            styles.messageText,
            styles.numberText,
            isUser && styles.userText,
          ]}
        >
          {num}.
        </Text>

        <Text
          style={[
            styles.messageText,
            styles.flexText,
            isUser && styles.userText,
          ]}
        >
          {renderInlineText(numberedText, isUser, `num-${index}`)}
        </Text>
      </View>
    );
  }

  return (
    <Text
      style={[
        styles.messageText,
        styles.normalLine,
        isHeading && styles.headingLine,
        isUser && styles.userText,
      ]}
    >
      {renderInlineText(line, isUser, `line-${index}`)}
    </Text>
  );
}

export default function ChatMessage({
  role,
  content,
  beta,
  timestamp,
  streaming,
  launchCard,
}: Props) {
  const isUser = role === 'user';
  const [collapsed, setCollapsed] = useState(false);

  const cleanContent = useMemo(() => cleanupText(content), [content]);
  const lines = useMemo(() => cleanContent.split('\n'), [cleanContent]);

  const hasText = cleanContent.length > 0;
  const shouldShowBubble = hasText || streaming;
  const shouldShowAvatar = !isUser && (shouldShowBubble || !!launchCard);

  const isLong = !isUser && lines.length > COLLAPSE_LINES;
  const visibleLines = isLong && collapsed ? lines.slice(0, COLLAPSE_LINES) : lines;

  if (!shouldShowBubble && !launchCard) {
    return null;
  }

  return (
    <View style={[styles.row, isUser ? styles.rowUser : styles.rowAssistant]}>
      {!isUser ? (
        <View style={styles.avatarWrap}>
          {shouldShowAvatar ? (
            <View style={styles.avatarCircle}>
              <Image
                source={require('../assets/images/clovertexFlower.png')}
                style={styles.avatarLogo}
                resizeMode="cover"
              />
            </View>
          ) : null}
        </View>
      ) : null}

      <View
        style={[
          styles.contentWrap,
          isUser ? styles.userContentWrap : styles.assistantContentWrap,
        ]}
      >
        {shouldShowBubble ? (
          <View
            style={[
              styles.bubble,
              isUser ? styles.userBubble : styles.assistantBubble,
            ]}
          >
            {hasText
              ? visibleLines.map((line, idx) => (
                  <MessageLine
                    key={`${idx}-${line}`}
                    line={line}
                    index={idx}
                    isUser={isUser}
                  />
                ))
              : null}

            {streaming ? <Text style={styles.cursor}>▍</Text> : null}

            {isLong ? (
              <TouchableOpacity
                onPress={() => setCollapsed((v) => !v)}
                activeOpacity={0.8}
              >
                <Text style={styles.moreText}>
                  {collapsed
                    ? `Show more (${lines.length - COLLAPSE_LINES} more lines)`
                    : 'Show less'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {!isUser && launchCard ? (
          <LaunchConfirmCard
            payload={launchCard.payload}
            schema={launchCard.schema}
            cost={launchCard.cost}
            disabled={launchCard.disabled}
            onPayloadChange={launchCard.onPayloadChange}
            onConfirm={launchCard.onConfirm}
            onCancel={launchCard.onCancel}
          />
        ) : null}

        {timestamp && !streaming && (shouldShowBubble || launchCard) ? (
          <Text
            style={[
              styles.timeText,
              isUser ? styles.timeUser : styles.timeAssistant,
            ]}
          >
            {fmtTime(timestamp)}
          </Text>
        ) : null}

        {beta ? (
          <View style={styles.betaBox}>
            <Text style={styles.betaText}>
              ⚠️ This feature is still in development — responses may not always
              be accurate.
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    marginBottom: 12,
  },

  rowUser: {
    justifyContent: 'flex-end',
  },

  rowAssistant: {
    justifyContent: 'flex-start',
    alignItems: 'flex-start',
  },

  avatarWrap: {
    width: 32,
    marginRight: 8,
    justifyContent: 'flex-end',
    alignSelf: 'stretch',
    paddingBottom: 18,
  },

  avatarCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D7E5F2',
    justifyContent: 'center',
    alignItems: 'center',
  },

  avatarLogo: {
    width: 28,
    height: 28,
  },

  contentWrap: {},

  assistantContentWrap: {
    maxWidth: '86%',
  },

  userContentWrap: {
    maxWidth: '78%',
  },

  bubble: {
    borderRadius: 16,
  },

  userBubble: {
    backgroundColor: '#1D52B8',
    borderBottomRightRadius: 4,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },

  assistantBubble: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D7E5F2',
    borderBottomLeftRadius: 4,
    paddingVertical: 14,
    paddingHorizontal: 14,
    shadowColor: '#004264',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    elevation: 1,
  },

  messageText: {
    fontSize: 14,
    lineHeight: 22,
    color: '#001A4D',
    fontWeight: '500',
  },

  normalLine: {
    marginBottom: 8,
  },

  headingLine: {
    fontWeight: '800',
    color: '#001A4D',
    marginTop: 6,
    marginBottom: 6,
  },

  boldText: {
    fontWeight: '800',
    color: '#001A4D',
  },

  codeText: {
    fontSize: 13,
    lineHeight: 22,
    color: '#001A4D',
    fontWeight: '700',
  },

  userText: {
    color: '#FFFFFF',
  },

  blankLine: {
    height: 8,
  },

  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 7,
  },

  bulletDot: {
    width: 16,
    fontWeight: '800',
  },

  numberText: {
    minWidth: 22,
    fontWeight: '800',
  },

  flexText: {
    flex: 1,
  },

  cursor: {
    color: '#004264',
    marginTop: 2,
  },

  moreText: {
    marginTop: 6,
    color: '#0046B8',
    fontSize: 12,
    fontWeight: '800',
  },

  timeText: {
    fontSize: 10.5,
    color: '#9AAED0',
    marginTop: 4,
  },

  timeUser: {
    alignSelf: 'flex-end',
  },

  timeAssistant: {
    alignSelf: 'flex-start',
    paddingLeft: 4,
  },

  betaBox: {
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFE58F',
    backgroundColor: '#FFF8E6',
    alignSelf: 'flex-start',
  },

  betaText: {
    fontSize: 11,
    color: '#926000',
    fontWeight: '600',
  },
});