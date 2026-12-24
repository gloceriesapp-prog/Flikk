import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowRight01Icon,
  BirthdayCakeIcon,
  CheckmarkCircle02Icon,
  InformationCircleIcon,
  Mail01Icon,
  PencilEdit02Icon,
  UserIcon,
} from '@hugeicons/core-free-icons';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { AppIcon } from '../../../components/AppIcon';
import { IconlyArrowLeft } from '../../../components/icons/iconly';
import { ApiError } from '../../../api/client';
import { useAuthStore } from '../../../store/useAuthStore';
import { APP_FONT } from '../../../theme/fonts';
import { useUpdateProfileField, type Profile, type ProfilePatch } from '../useProfile';
import {
  EMPTY_PROFILE_EXTRAS,
  GENDER_OPTIONS,
  displayBirthdateToIso,
  formatBirthdateInput,
  isoToDisplayBirthdate,
  isValidBirthdate,
  isValidEmail,
  joinFullName,
  loadProfileExtras,
  saveProfileExtras,
  splitFullName,
  type ProfileExtras,
} from '../profileExtras';

interface Props {
  profile: Profile;
  onAddAddress?: () => void;
}

const CANVAS = '#F0F0F5';
const INK = '#1C1F26';
const MUTED = '#6E727B';
const SECTION_TITLE = '#7B7F88';
const VERIFIED = '#11A770';
const BANNER_BG = '#66686E';
const PROGRESS_AMBER = '#F5B000';
const PROGRESS_BADGE = '#FFD22B';
const SAVE_DISABLED = '#D2D2D6';

function formatPhone(phone: string): string {
  const digits = phone.replace(/^\+91/, '');
  if (digits.length !== 10) return phone;
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

export function AccountDetailsCard({ profile, onAddAddress: _onAddAddress }: Props) {
  useLanguageRender();
  const insets = useSafeAreaInsets();
  const customerId = useAuthStore((state) => state.customerId);
  const { mutateAsync: saveProfileRemote, isPending } = useUpdateProfileField();

  const [extras, setExtras] = useState<ProfileExtras>(EMPTY_PROFILE_EXTRAS);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const [emailDraft, setEmailDraft] = useState('');
  const [firstNameDraft, setFirstNameDraft] = useState('');
  const [lastNameDraft, setLastNameDraft] = useState('');
  const [birthdateDraft, setBirthdateDraft] = useState('');
  const [genderDraft, setGenderDraft] = useState('');
  const [showBirthdateInput, setShowBirthdateInput] = useState(false);
  const [showGenderPicker, setShowGenderPicker] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [savingLocal, setSavingLocal] = useState(false);

  useEffect(() => {
    if (!customerId) return;
    let active = true;
    void loadProfileExtras(customerId).then((loaded) => {
      if (active) setExtras(loaded);
    });
    return () => {
      active = false;
    };
  }, [customerId]);

  const effectiveExtras: ProfileExtras = {
    email: profile.email?.trim() || extras.email,
    birthdate: isoToDisplayBirthdate(profile.birthday) || extras.birthdate,
    gender: profile.gender?.trim() || extras.gender,
  };

  const displayName = profile.name?.trim() || '';
  const hasName = displayName.length > 0;
  const hasEmail = effectiveExtras.email.trim().length > 0;
  const hasBirthdate = effectiveExtras.birthdate.trim().length > 0;
  const hasGender = effectiveExtras.gender.trim().length > 0;

  const completedSteps =
    1 + (hasName ? 1 : 0) + (hasEmail ? 1 : 0) + (hasBirthdate ? 1 : 0) + (hasGender ? 1 : 0);
  const completionPct = Math.round((completedSteps / 5) * 100);
  const isComplete = completedSteps === 5;

  const initial = (displayName.charAt(0) || profile.phone.replace(/^\+91/, '').charAt(0) || 'G').toUpperCase();
  const formattedPhone = formatPhone(profile.phone);

  const combinedDraftName = joinFullName(firstNameDraft, lastNameDraft);
  const nameChanged = combinedDraftName !== displayName;
  const extrasChanged =
    emailDraft.trim() !== effectiveExtras.email ||
    birthdateDraft.trim() !== effectiveExtras.birthdate ||
    genderDraft.trim() !== effectiveExtras.gender;
  const isSaving = isPending || savingLocal;
  const canSave = !isSaving && (nameChanged || extrasChanged);

  function openEditor() {
    const parts = splitFullName(displayName);
    setFirstNameDraft(parts.firstName);
    setLastNameDraft(parts.lastName);
    setEmailDraft(effectiveExtras.email);
    setBirthdateDraft(effectiveExtras.birthdate);
    setGenderDraft(effectiveExtras.gender);
    setShowBirthdateInput(Boolean(effectiveExtras.birthdate));
    setShowGenderPicker(false);
    setErrorText(null);
    setIsEditorOpen(true);
  }

  function closeEditor() {
    if (isSaving) return;
    setErrorText(null);
    setIsEditorOpen(false);
  }

  async function persistExtras(nextExtras: ProfileExtras) {
    setExtras(nextExtras);
    if (customerId) {
      setSavingLocal(true);
      try {
        await saveProfileExtras(customerId, nextExtras);
      } finally {
        setSavingLocal(false);
      }
    }
  }

  async function handleSave() {
    const nextEmail = emailDraft.trim();
    const nextBirthdate = birthdateDraft.trim();
    const nextGender = genderDraft.trim();

    if (!isValidEmail(nextEmail)) {
      setErrorText('Enter a valid email address, or leave it blank.');
      return;
    }
    if (!isValidBirthdate(nextBirthdate)) {
      setErrorText('Enter a valid birthdate in DD / MM / YYYY format.');
      return;
    }
    if (nameChanged && !combinedDraftName) {
      setErrorText('Enter your first name to update your profile.');
      return;
    }

    setErrorText(null);
    const nextExtras: ProfileExtras = {
      email: nextEmail,
      birthdate: nextBirthdate,
      gender: nextGender,
    };

    const patch: ProfilePatch = {};
    if (nameChanged) patch.name = combinedDraftName;
    if (emailDraft.trim() !== effectiveExtras.email) patch.email = nextEmail || null;
    if (birthdateDraft.trim() !== effectiveExtras.birthdate) {
      patch.birthday = nextBirthdate ? displayBirthdateToIso(nextBirthdate) : null;
    }
    if (genderDraft.trim() !== effectiveExtras.gender) patch.gender = nextGender || null;

    try {
      await saveProfileRemote(patch);
      if (extrasChanged) await persistExtras(nextExtras);
      setIsEditorOpen(false);
    } catch (err) {
      // Live backend not migrated yet: persist name to server + extras locally.
      if (err instanceof ApiError && (err.code === 'PROFILE_SCHEMA_PENDING' || err.code === 'INVALID_PROFILE_FIELDS')) {
        if (nameChanged) {
          try {
            await saveProfileRemote({ name: combinedDraftName });
          } catch {
            return;
          }
        }
        if (extrasChanged) await persistExtras(nextExtras);
        setIsEditorOpen(false);
      }
    }
  }

  const nextHint = !hasName
    ? 'Add your name to personalize your account'
    : !hasEmail
      ? 'Add your email for receipts and updates'
      : !hasBirthdate || !hasGender
        ? 'Finish more info to complete your profile'
        : 'All set for fast delivery on Gloceries';

  return (
    <>
      <View style={styles.card}>
        <View style={styles.topBody}>
          <View style={styles.row}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityHint={translateUI('ui.3ad8e641c33d11de', undefined, 'Edit your profile')}
              onPress={openEditor}
              style={styles.info}
            >
              <View style={styles.greetingRow}>
                <Text style={styles.greeting} numberOfLines={1}>
                  Encha ullar?
                </Text>
                {displayName ? (
                  <Text style={styles.greetingName} numberOfLines={1}>
                    {displayName}
                  </Text>
                ) : null}
              </View>
              <Text style={styles.phone} numberOfLines={1}>
                {formattedPhone}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={translateUI('ui.3ad8e641c33d11de', undefined, 'Edit')}
              onPress={openEditor}
              style={styles.editPill}
              className="active:opacity-70"
            >
              <Text style={styles.editText}>{translateUI('ui.edit', undefined, 'Edit')}</Text>
            </Pressable>
          </View>

          <View style={styles.progressSection}>
            <View style={styles.progressRow}>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${completionPct}%`,
                      backgroundColor: isComplete ? VERIFIED : PROGRESS_AMBER,
                    },
                  ]}
                />
              </View>
              <View style={[styles.pctBadge, isComplete && styles.pctBadgeComplete]}>
                <Text style={[styles.pctText, isComplete && styles.pctTextComplete]}>
                  {completionPct}%
                </Text>
              </View>
            </View>
            <Text style={styles.progressCaption}>
              {isComplete
                ? 'Your profile is complete!'
                : 'Complete your profile to personalize your experience'}
            </Text>
          </View>
        </View>

        <Pressable
          accessibilityRole={isComplete ? 'text' : 'button'}
          disabled={isComplete}
          onPress={openEditor}
          style={[styles.footerStrip, isComplete && styles.footerStripComplete]}
          className={isComplete ? undefined : 'active:opacity-80'}
        >
          <Text style={[styles.footerHint, isComplete && styles.footerHintComplete]} numberOfLines={1}>
            {nextHint}
          </Text>
          <View style={styles.footerCta}>
            {isComplete ? (
              <AppIcon icon={CheckmarkCircle02Icon} size={15} color={VERIFIED} strokeWidth={2.2} />
            ) : (
              <>
                <Text style={styles.footerCtaText}>Update</Text>
                <View style={styles.footerArrow}>
                  <AppIcon icon={ArrowRight01Icon} size={11} color="#FFFFFF" strokeWidth={2.6} />
                </View>
              </>
            )}
          </View>
        </Pressable>
      </View>

      {/* Full-screen Profile editor matching Noon's exact layout */}
      <Modal
        visible={isEditorOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={closeEditor}
      >
        <View style={styles.editorScreen}>
          <View style={[styles.editorHeader, { paddingTop: Math.max(insets.top, 12) + 4 }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={closeEditor}
              disabled={isSaving}
              style={styles.editorBackButton}
              className="active:opacity-70"
            >
              <IconlyArrowLeft size={19} color={INK} />
            </Pressable>
            <Text accessibilityRole="header" style={styles.editorHeaderTitle}>
              Profile
            </Text>
          </View>

          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.editorFlex}
          >
            <ScrollView
              style={styles.editorFlex}
              contentContainerStyle={styles.editorContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.completionBanner}>
                <View style={styles.bannerTopRow}>
                  <View style={styles.bannerAvatar}>
                    <Text style={styles.bannerAvatarText}>
                      {(firstNameDraft.trim().charAt(0) || initial).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.bannerCopy}>
                    {isComplete
                      ? 'Your profile is complete!'
                      : 'You are few steps away from personalizing your experience!'}
                  </Text>
                </View>
                <View style={styles.progressRow}>
                  <View style={styles.bannerTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${completionPct}%`,
                          backgroundColor: isComplete ? VERIFIED : PROGRESS_AMBER,
                        },
                      ]}
                    />
                  </View>
                  <View style={[styles.pctBadge, isComplete && styles.pctBadgeComplete]}>
                    <Text style={[styles.pctText, isComplete && styles.pctTextComplete]}>
                      {completionPct}%
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.editorSection}>
                <Text accessibilityRole="header" style={styles.editorSectionTitle}>
                  Personal information
                </Text>
                <View style={styles.editorCard}>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Email</Text>
                    <View style={styles.inputBox}>
                      <AppIcon icon={Mail01Icon} size={18} color={INK} strokeWidth={1.7} />
                      <TextInput
                        accessibilityLabel="Email"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        maxLength={254}
                        value={emailDraft}
                        onChangeText={(value) => {
                          setEmailDraft(value);
                          if (errorText) setErrorText(null);
                        }}
                        placeholder="Add your email"
                        placeholderTextColor="#9CA0A8"
                        editable={!isSaving}
                        style={styles.inputText}
                      />
                    </View>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>First Name</Text>
                    <View style={styles.inputBox}>
                      <TextInput
                        accessibilityLabel="First Name"
                        maxLength={50}
                        value={firstNameDraft}
                        onChangeText={(value) => {
                          setFirstNameDraft(value);
                          if (errorText) setErrorText(null);
                        }}
                        placeholder="First Name"
                        placeholderTextColor="#9CA0A8"
                        editable={!isSaving}
                        style={styles.inputText}
                      />
                      <AppIcon icon={PencilEdit02Icon} size={17} color="#8E929B" strokeWidth={1.7} />
                    </View>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Last Name</Text>
                    <View style={styles.inputBox}>
                      <TextInput
                        accessibilityLabel="Last Name"
                        maxLength={50}
                        value={lastNameDraft}
                        onChangeText={(value) => {
                          setLastNameDraft(value);
                          if (errorText) setErrorText(null);
                        }}
                        placeholder="Last Name"
                        placeholderTextColor="#9CA0A8"
                        editable={!isSaving}
                        style={styles.inputText}
                      />
                      <AppIcon icon={PencilEdit02Icon} size={17} color="#8E929B" strokeWidth={1.7} />
                    </View>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Phone number</Text>
                    <View style={styles.readonlyBox}>
                      <Text style={styles.readonlyValue}>{formattedPhone}</Text>
                      <AppIcon icon={CheckmarkCircle02Icon} size={19} color={VERIFIED} strokeWidth={2.2} />
                    </View>
                    <View style={styles.infoNoteRow}>
                      <AppIcon icon={InformationCircleIcon} size={14} color="#8E929B" strokeWidth={1.8} />
                      <Text style={styles.infoNoteText}>
                        This can be used to login to all Gloceries apps
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              <View style={styles.editorSection}>
                <Text accessibilityRole="header" style={styles.editorSectionTitle}>
                  More information
                </Text>
                <View style={styles.editorCard}>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Birthdate</Text>
                    {showBirthdateInput ? (
                      <View style={styles.inputBox}>
                        <AppIcon icon={BirthdayCakeIcon} size={18} color={INK} strokeWidth={1.7} />
                        <TextInput
                          accessibilityLabel="Birthdate"
                          keyboardType="number-pad"
                          maxLength={14}
                          value={birthdateDraft}
                          onChangeText={(value) => {
                            setBirthdateDraft(formatBirthdateInput(value));
                            if (errorText) setErrorText(null);
                          }}
                          placeholder="DD / MM / YYYY"
                          placeholderTextColor="#9CA0A8"
                          editable={!isSaving}
                          style={styles.inputText}
                        />
                        {birthdateDraft ? (
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => setBirthdateDraft('')}
                            className="active:opacity-70"
                          >
                            <Text style={styles.actionLinkMuted}>Clear</Text>
                          </Pressable>
                        ) : null}
                      </View>
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setShowBirthdateInput(true)}
                        style={styles.inputBox}
                        className="active:bg-[#F7F7FA]"
                      >
                        <AppIcon icon={BirthdayCakeIcon} size={18} color={INK} strokeWidth={1.7} />
                        <Text style={styles.placeholderValue}>DD / MM / YYYY</Text>
                        <Text style={styles.actionLink}>Add</Text>
                      </Pressable>
                    )}
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Gender</Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setShowGenderPicker((open) => !open)}
                      style={styles.inputBox}
                      className="active:bg-[#F7F7FA]"
                    >
                      <AppIcon icon={UserIcon} size={18} color={INK} strokeWidth={1.7} />
                      <Text
                        style={[
                          styles.pickerValue,
                          !genderDraft && styles.placeholderValue,
                        ]}
                      >
                        {genderDraft || 'Select gender'}
                      </Text>
                      <Text style={styles.actionLink}>{genderDraft ? 'Edit' : 'Add'}</Text>
                    </Pressable>

                    {showGenderPicker ? (
                      <View style={styles.genderChips}>
                        {GENDER_OPTIONS.map((option) => {
                          const selected = genderDraft === option;
                          return (
                            <Pressable
                              key={option}
                              accessibilityRole="button"
                              accessibilityState={{ selected }}
                              onPress={() => {
                                setGenderDraft(selected ? '' : option);
                                setShowGenderPicker(false);
                              }}
                              style={[styles.genderChip, selected && styles.genderChipSelected]}
                              className="active:opacity-75"
                            >
                              <Text
                                style={[
                                  styles.genderChipText,
                                  selected && styles.genderChipTextSelected,
                                ]}
                              >
                                {option}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>

              {errorText ? (
                <Text style={styles.errorBanner}>{errorText}</Text>
              ) : null}
            </ScrollView>

            <View style={[styles.editorFooter, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
              <Pressable
                accessibilityRole="button"
                disabled={!canSave}
                onPress={() => void handleSave()}
                style={[styles.saveButton, !canSave && styles.saveButtonDisabled]}
                className={canSave ? 'active:opacity-85' : undefined}
              >
                {isSaving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={[styles.saveButtonText, !canSave && styles.saveButtonTextDisabled]}>
                    {translateUI('ui.1509f561f2416598', undefined, 'Save')}
                  </Text>
                )}
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  topBody: {
    paddingHorizontal: 16,
    paddingTop: 15,
    paddingBottom: 13,
    gap: 13,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: CANVAS,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 18,
    color: INK,
    includeFontPadding: false,
  },
  info: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  greetingRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 5,
  },
  greeting: {
    fontFamily: APP_FONT.bold,
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: -0.25,
    color: INK,
    includeFontPadding: false,
  },
  greetingName: {
    fontFamily: APP_FONT.bold,
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: -0.25,
    color: INK,
    flexShrink: 1,
    includeFontPadding: false,
  },
  phone: {
    fontFamily: APP_FONT.medium,
    fontSize: 13.5,
    lineHeight: 17,
    color: MUTED,
    includeFontPadding: false,
  },
  editPill: {
    backgroundColor: CANVAS,
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 13.5,
    lineHeight: 17,
    color: INK,
    includeFontPadding: false,
  },
  progressSection: {
    gap: 6,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  progressTrack: {
    flex: 1,
    height: 4.5,
    borderRadius: 999,
    backgroundColor: '#EAECEF',
    overflow: 'hidden',
  },
  progressFill: {
    height: 4.5,
    borderRadius: 999,
  },
  pctBadge: {
    borderRadius: 999,
    backgroundColor: PROGRESS_BADGE,
    paddingHorizontal: 9,
    paddingVertical: 2.5,
    minWidth: 42,
    alignItems: 'center',
  },
  pctBadgeComplete: {
    backgroundColor: '#E5F5EE',
  },
  pctText: {
    fontFamily: APP_FONT.bold,
    fontSize: 11,
    lineHeight: 14,
    color: INK,
    includeFontPadding: false,
  },
  pctTextComplete: {
    color: VERIFIED,
  },
  progressCaption: {
    fontFamily: APP_FONT.medium,
    fontSize: 12.5,
    lineHeight: 16,
    color: MUTED,
    includeFontPadding: false,
  },
  footerStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#E8EEF5',
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  footerStripComplete: {
    backgroundColor: '#EBF6F1',
  },
  footerHint: {
    flex: 1,
    fontFamily: APP_FONT.semibold,
    fontSize: 12.5,
    lineHeight: 16,
    color: INK,
    includeFontPadding: false,
  },
  footerHintComplete: {
    color: '#0E7B52',
  },
  footerCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerCtaText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 12.5,
    color: INK,
    includeFontPadding: false,
  },
  footerArrow: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: INK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorScreen: {
    flex: 1,
    backgroundColor: CANVAS,
  },
  editorFlex: {
    flex: 1,
  },
  editorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E7E8EC',
  },
  editorBackButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9EAEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorHeaderTitle: {
    fontFamily: APP_FONT.bold,
    fontSize: 18,
    lineHeight: 22,
    color: INK,
    includeFontPadding: false,
  },
  editorContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 32,
    gap: 18,
  },
  completionBanner: {
    borderRadius: 20,
    backgroundColor: BANNER_BG,
    paddingHorizontal: 18,
    paddingVertical: 18,
    gap: 16,
  },
  bannerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  bannerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerAvatarText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 19,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  bannerCopy: {
    flex: 1,
    fontFamily: APP_FONT.medium,
    fontSize: 15,
    lineHeight: 21,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  bannerTrack: {
    flex: 1,
    height: 4.5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.22)',
    overflow: 'hidden',
  },
  editorSection: {
    gap: 8,
  },
  editorSectionTitle: {
    fontFamily: APP_FONT.semibold,
    fontSize: 15,
    lineHeight: 20,
    color: SECTION_TITLE,
    paddingHorizontal: 4,
    includeFontPadding: false,
  },
  editorCard: {
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    padding: 16,
    gap: 16,
  },
  fieldGroup: {
    gap: 7,
  },
  fieldLabel: {
    fontFamily: APP_FONT.semibold,
    fontSize: 14,
    lineHeight: 18,
    color: INK,
    includeFontPadding: false,
  },
  inputBox: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E1E3E8',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
  },
  inputText: {
    flex: 1,
    fontFamily: APP_FONT.semibold,
    fontSize: 15,
    color: INK,
    paddingVertical: 12,
  },
  pickerValue: {
    flex: 1,
    fontFamily: APP_FONT.semibold,
    fontSize: 15,
    color: INK,
    includeFontPadding: false,
  },
  placeholderValue: {
    flex: 1,
    fontFamily: APP_FONT.medium,
    fontSize: 15,
    color: '#9CA0A8',
    includeFontPadding: false,
  },
  actionLink: {
    fontFamily: APP_FONT.semibold,
    fontSize: 14,
    color: INK,
    includeFontPadding: false,
  },
  actionLinkMuted: {
    fontFamily: APP_FONT.medium,
    fontSize: 13,
    color: MUTED,
    includeFontPadding: false,
  },
  readonlyBox: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E1E3E8',
    backgroundColor: '#FAFAFC',
    paddingHorizontal: 14,
  },
  readonlyValue: {
    fontFamily: APP_FONT.semibold,
    fontSize: 15,
    color: INK,
    includeFontPadding: false,
  },
  infoNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 2,
  },
  infoNoteText: {
    fontFamily: APP_FONT.medium,
    fontSize: 12.5,
    color: SECTION_TITLE,
    includeFontPadding: false,
  },
  genderChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 4,
  },
  genderChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE0E8',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  genderChipSelected: {
    borderColor: INK,
    backgroundColor: INK,
  },
  genderChipText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 13,
    color: INK,
    includeFontPadding: false,
  },
  genderChipTextSelected: {
    color: '#FFFFFF',
  },
  errorBanner: {
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: APP_FONT.medium,
    fontSize: 13,
    color: '#B91C1C',
  },
  editorFooter: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E7E8EC',
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  saveButton: {
    height: 50,
    borderRadius: 12,
    backgroundColor: INK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: SAVE_DISABLED,
  },
  saveButtonText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 15.5,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  saveButtonTextDisabled: {
    color: '#8E929B',
  },
});
