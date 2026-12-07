import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

// CRITICAL: pass firebaseConfig.firestoreDatabaseId for named Firestore database
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  code?: string;
  reason?: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
    }[];
  };
}

export function getFirestoreErrorCode(err: unknown): string {
  if (!err) return '';
  if (typeof err === 'object' && err !== null) {
    const rawCode = (err as { code?: unknown }).code;
    if (typeof rawCode === 'string' && rawCode.trim()) {
      return rawCode.replace(/^firestore\//, '').trim().toLowerCase();
    }
  }
  const msg = err instanceof Error ? err.message : String(err);
  // Check JSON payload if wrapped by handleFirestoreError
  try {
    if (msg.startsWith('{')) {
      const parsed = JSON.parse(msg) as { code?: string; error?: string };
      if (typeof parsed.code === 'string' && parsed.code) {
        return parsed.code.replace(/^firestore\//, '').trim().toLowerCase();
      }
    }
  } catch {
    // Fallback to string matching
  }
  const lower = msg.toLowerCase();
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return 'permission-denied';
  }
  if (lower.includes('unauthenticated')) return 'unauthenticated';
  if (lower.includes('the client is offline') || lower.includes('unavailable')) return 'unavailable';
  if (lower.includes('deadline-exceeded') || lower.includes('timeout')) return 'deadline-exceeded';
  if (lower.includes('not-found') || lower.includes('no document to update')) return 'not-found';
  if (lower.includes('already-exists')) return 'already-exists';
  if (lower.includes('resource-exhausted') || lower.includes('quota')) return 'resource-exhausted';
  if (lower.includes('invalid-argument')) return 'invalid-argument';
  if (lower.includes('aborted')) return 'aborted';
  if (lower.includes('failed-precondition')) return 'failed-precondition';
  return '';
}

function classifyErrorReason(code: string, message: string): string {
  switch (code) {
    case 'permission-denied':
      return 'Firestore 보안 규칙 또는 이메일 인증 상태에 의해 쓰기 권한이 거부되었습니다.';
    case 'unauthenticated':
      return '인증 세션이 만료되었거나 로그인 상태가 유효하지 않습니다.';
    case 'unavailable':
      return '네트워크 연결이 끊어졌거나 Firestore 서버에 일시적으로 연결할 수 없습니다.';
    case 'deadline-exceeded':
      return '서버 응답 시간이 초과되었습니다.';
    case 'not-found':
      return '대상 클라우드 문서를 찾지 못해 동기화 복구가 필요합니다.';
    case 'already-exists':
      return '문서가 이미 존재하여 덮어쓰기 충돌이 발생했습니다.';
    case 'resource-exhausted':
      return '요청 한도 또는 문서 크기 제한에 도달했습니다.';
    case 'invalid-argument':
      return '저장 데이터 형식이 Firestore 제약 조건과 일치하지 않습니다.';
    case 'aborted':
      return '동시 쓰기 충돌로 요청이 중단되었습니다.';
    case 'failed-precondition':
      return '클라우드 동기화 사전 조건이 충족되지 않았습니다.';
    default:
      return message.includes('network')
        ? '네트워크 연결 상태가 불안정합니다.'
        : '알 수 없는 클라우드 동기화 오류가 발생했습니다.';
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const code = getFirestoreErrorCode(error) || 'unknown';
  const rawMessage = error instanceof Error ? error.message : String(error);
  const reason = classifyErrorReason(code, rawMessage);
  const providerIds =
    auth.currentUser?.providerData?.map((provider) => ({
      providerId: provider.providerId,
    })) || [];

  const errInfo: FirestoreErrorInfo = {
    error: rawMessage,
    code,
    reason,
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      // PII(email) never logged to console
      email: auth.currentUser?.email ? '[redacted]' : null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo: providerIds,
    },
    operationType,
    path,
  };

  console.error(
    '[HARUON CloudSync Error]',
    JSON.stringify({
      code,
      reason,
      operationType,
      path,
      signedIn: Boolean(auth.currentUser),
      userId: auth.currentUser?.uid ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      providers: providerIds.map((p) => p.providerId).filter(Boolean),
    })
  );

  const wrapped = new Error(JSON.stringify(errInfo)) as Error & {
    code?: string;
    reason?: string;
  };
  wrapped.code = code;
  wrapped.reason = reason;
  throw wrapped;
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('[HARUON CloudSync] Firestore client is offline. Check network/config.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

export function isPermissionDeniedError(err: unknown): boolean {
  if (!err) return false;
  const code = getFirestoreErrorCode(err);
  if (code === 'permission-denied') return true;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('permission-denied') ||
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('PERMISSION_DENIED')
  );
}

export function isNetworkOrOfflineError(err: unknown): boolean {
  if (!err) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  const code = getFirestoreErrorCode(err);
  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'failed-precondition' ||
    code === 'aborted'
  ) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('unavailable') ||
    msg.includes('network') ||
    msg.includes('the client is offline') ||
    msg.includes('Failed to get document because the client is offline')
  );
}

export function isRetryableCloudError(err: unknown): boolean {
  if (!err) return false;
  if (isNetworkOrOfflineError(err)) return true;
  const code = getFirestoreErrorCode(err);
  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'aborted' ||
    code === 'internal' ||
    code === 'unknown' ||
    code === 'resource-exhausted'
  );
}

export function getCloudSaveErrorFeedback(
  err: unknown,
  emailVerified: boolean
): {
  code: string;
  retryable: boolean;
  needsVerification: boolean;
  message: string;
} {
  const code = getFirestoreErrorCode(err) || 'unknown';

  if (!emailVerified && isPermissionDeniedError(err)) {
    return {
      code,
      retryable: false,
      needsVerification: true,
      message: '이메일 인증을 완료해야 클라우드에 저장됩니다. 작성 내용은 이 기기에 임시 보관 중입니다.',
    };
  }

  if (isNetworkOrOfflineError(err)) {
    return {
      code,
      retryable: true,
      needsVerification: false,
      message:
        '네트워크 연결이 불안정하거나 오프라인 상태입니다. 변경 사항은 이 기기에 임시 보관되며 연결이 복구되면 자동으로 다시 저장합니다.',
    };
  }

  if (code === 'unauthenticated') {
    return {
      code,
      retryable: false,
      needsVerification: false,
      message:
        '로그인 세션이 만료되어 클라우드 저장이 보류되었습니다. 다시 로그인하면 기기에 보관된 내용이 안전하게 저장됩니다.',
    };
  }

  if (code === 'permission-denied') {
    return {
      code,
      retryable: true,
      needsVerification: false,
      message:
        '계정 권한 확인에 실패해 기기에 임시 보관 중입니다. 잠시 후 자동으로 다시 동기화됩니다.',
    };
  }

  if (code === 'resource-exhausted') {
    return {
      code,
      retryable: true,
      needsVerification: false,
      message:
        '일시적으로 클라우드 요청 한도에 도달했습니다. 데이터는 기기에 임시 보관되며 잠시 후 자동 재시도합니다.',
    };
  }

  if (code === 'invalid-argument') {
    return {
      code,
      retryable: false,
      needsVerification: false,
      message:
        '일부 입력 데이터가 클라우드 저장 제한을 초과했습니다. 변경 내용은 기기에 임시 보관 중이며 설정에서 JSON 백업을 권장합니다.',
    };
  }

  return {
    code,
    retryable: true,
    needsVerification: false,
    message:
      '클라우드 저장 중 일시적인 오류가 발생했습니다. 최신 내용은 이 기기에 임시 보관되며 자동으로 재시도합니다.',
  };
}

export function getKoreanAuthErrorMessage(err: unknown): {
  message: string;
  isProviderDisabled?: boolean;
  isUnauthorizedDomain?: boolean;
  unauthorizedHostname?: string;
} {
  const code = (err as { code?: string })?.code ?? '';
  const rawMsg = err instanceof Error ? err.message : String(err ?? '');

  if (code === 'auth/email-already-in-use') {
    return {
      message: '이미 가입된 이메일 주소입니다. 로그인하거나 다른 이메일을 사용해 주세요.',
    };
  }
  if (
    code === 'auth/wrong-password' ||
    code === 'auth/invalid-credential' ||
    code === 'auth/invalid-login-credentials'
  ) {
    return {
      message: '이메일 또는 비밀번호가 올바르지 않습니다. 다시 확인해 주세요.',
    };
  }
  if (code === 'auth/user-not-found') {
    return {
      message: '등록되지 않은 이메일입니다. 회원가입 후 이용해 주세요.',
    };
  }
  if (code === 'auth/invalid-email') {
    return {
      message: '올바른 이메일 주소 형식을 입력해 주세요.',
    };
  }
  if (code === 'auth/weak-password') {
    return {
      message: '비밀번호는 6자 이상으로 설정해 주세요.',
    };
  }
  if (code === 'auth/too-many-requests') {
    return {
      message: '로그인 시도가 여러 번 실패하여 잠시 제한되었습니다. 잠시 후 다시 시도해 주세요.',
    };
  }
  if (code === 'auth/network-request-failed') {
    return {
      message: '네트워크 연결이 원활하지 않습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.',
    };
  }
  if (code === 'auth/popup-closed-by-user') {
    return {
      message: 'Google 로그인 창이 닫혔습니다. 다시 시도해 주세요.',
    };
  }
  if (code === 'auth/popup-blocked') {
    return {
      message: '브라우저에서 로그인 팝업이 차단되었습니다. 팝업 허용 후 다시 시도해 주세요.',
    };
  }
  if (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/admin-restricted-operation' ||
    rawMsg.includes('OPERATION_NOT_ALLOWED') ||
    rawMsg.includes('PASSWORD_LOGIN_DISABLED')
  ) {
    return {
      isProviderDisabled: true,
      message:
        'Firebase Console의 Authentication > Sign-in method에서 해당 로그인 방식(이메일/비밀번호 또는 Google)이 아직 활성화되지 않았습니다. Console에서 활성화한 뒤 다시 시도해 주세요.',
    };
  }
  if (code === 'auth/unauthorized-domain') {
    const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
    return {
      isUnauthorizedDomain: true,
      unauthorizedHostname: hostname,
      message: hostname
        ? `현재 접속 도메인(${hostname})이 Firebase Console의 승인된 도메인(Authorized domains)에 등록되어 있지 않습니다.`
        : '현재 접속 도메인이 Firebase Console의 승인된 도메인(Authorized domains)에 등록되어 있지 않습니다.',
    };
  }
  if (code === 'auth/user-disabled') {
    return {
      message: '비활성화된 계정입니다. 관리자에게 문의해 주세요.',
    };
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return {
      message:
        '이미 다른 로그인 방식으로 가입된 이메일입니다. 기존에 사용하신 방식으로 로그인해 주세요.',
    };
  }

  if (rawMsg.includes('network')) {
    return {
      message: '네트워크 연결 상태를 확인한 뒤 다시 시도해 주세요.',
    };
  }

  return {
    message: '인증 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
  };
}
