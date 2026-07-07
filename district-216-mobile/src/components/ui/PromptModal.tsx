import React, { useEffect, useState } from 'react';
import { Modal, View, Text } from 'react-native';
import { COLORS, SPACING, RADIUS } from '../../lib/theme';
import { Input } from './Input';
import { Button } from './Button';
import { KeyboardSheet } from './KeyboardSheet';

/**
 * Cross-platform replacement for `Alert.prompt` (which is iOS-only and
 * silently no-ops on Android).
 *
 * Render once near a screen root and drive it via state:
 *
 *   const [prompt, setPrompt] = useState<PromptConfig | null>(null);
 *   ...
 *   <PromptModal
 *     config={prompt}
 *     onClose={() => setPrompt(null)}
 *   />
 *
 *   // To trigger:
 *   setPrompt({
 *     title: 'Add Guest',
 *     message: 'Enter guest name:',
 *     placeholder: 'Guest name',
 *     submitLabel: 'Add',
 *     onSubmit: (name) => addGuestMutation.mutate({ name }),
 *   });
 */
export type PromptConfig = {
  title: string;
  message?: string;
  placeholder?: string;
  defaultValue?: string;
  submitLabel?: string;
  cancelLabel?: string;
  /** Called with the trimmed string. Empty input is rejected (not called). */
  onSubmit: (value: string) => void;
  /** Optional cancel callback. */
  onCancel?: () => void;
  /** Capitalize first letter of each word (good for names). Default true. */
  autoCapitalizeWords?: boolean;
};

export function PromptModal({
  config,
  onClose,
}: {
  config: PromptConfig | null;
  onClose: () => void;
}) {
  const [value, setValue] = useState('');

  useEffect(() => {
    setValue(config?.defaultValue ?? '');
  }, [config]);

  const submit = () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    config?.onSubmit(trimmed);
    onClose();
  };

  const cancel = () => {
    config?.onCancel?.();
    onClose();
  };

  return (
    <Modal
      visible={!!config}
      transparent
      animationType="fade"
      onRequestClose={cancel}
    >
      <KeyboardSheet
        onClose={cancel}
        align="center"
        contentStyle={{ marginHorizontal: SPACING.lg }}
      >
        <View
          style={{
            backgroundColor: COLORS.cardBg,
            borderRadius: RADIUS.lg,
            borderWidth: 1,
            borderColor: COLORS.border,
            padding: SPACING.lg,
          }}
        >
          <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: '700', marginBottom: SPACING.xs }}>
            {config?.title}
          </Text>
          {config?.message ? (
            <Text style={{ color: COLORS.textSecondary, fontSize: 13, lineHeight: 19, marginBottom: SPACING.md }}>
              {config.message}
            </Text>
          ) : null}
          <Input
            value={value}
            onChangeText={setValue}
            placeholder={config?.placeholder ?? ''}
            autoFocus
            autoCapitalize={config?.autoCapitalizeWords === false ? 'sentences' : 'words'}
            returnKeyType="done"
            onSubmitEditing={submit}
          />
          <View style={{ flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.lg }}>
            <Button
              title={config?.cancelLabel ?? 'Cancel'}
              variant="ghost"
              onPress={cancel}
              style={{ flex: 1 }}
            />
            <Button
              title={config?.submitLabel ?? 'OK'}
              onPress={submit}
              disabled={!value.trim()}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </KeyboardSheet>
    </Modal>
  );
}
