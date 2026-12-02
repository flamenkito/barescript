export const USER_SCRIPTS_HELP =
  'Enable Allow User Scripts in BareScript’s extension details at chrome://extensions. ' +
  'On Chrome 135–137, enable Developer mode instead, then reload the page.';

export const INJECTION_ERROR_PREFIX = 'injection-error:';

export interface InjectionError {
  scriptId: string;
  scriptName: string;
  message: string;
  timestamp: number;
}

export async function checkUserScriptsAccess(): Promise<void> {
  try {
    if (typeof chrome.userScripts?.execute !== 'function') {
      throw new Error('The userScripts.execute API is unavailable (Chrome 135+ required).');
    }
    // Checking only for the API object misses permission revoked while the
    // service worker is running.
    await chrome.userScripts.getScripts();
  } catch (error) {
    throw new Error(`${USER_SCRIPTS_HELP} ${String(error)}`);
  }
}

export async function executeUserScript(tabId: number, code: string): Promise<void> {
  await checkUserScriptsAccess();

  // Pass source to the browser, not to page-world eval/Function sinks.
  // Those sinks fail on sites enforcing Trusted Types, including YouTube.
  const results = await chrome.userScripts.execute({
    target: { tabId },
    world: 'MAIN',
    // MAIN-world runtime exceptions are not consistently included in the
    // browser's InjectionResult.error. Return an explicit serializable result.
    js: [{
      code: `(() => {
        try {
          ${code}
          return { __barescriptSuccess: true };
        } catch (error) {
          let message = 'Unknown script error';
          try { message = String(error); } catch {}
          return { __barescriptError: message };
        }
      })()`,
    }],
    injectImmediately: true,
  });

  if (results.length === 0) {
    throw new Error('No target frame received the script.');
  }

  const errors = results.flatMap((result) => {
    const value = result.result as {
      __barescriptError?: string;
      __barescriptSuccess?: boolean;
    } | undefined;
    const error = result.error ?? value?.__barescriptError;
    if (error !== undefined) return [`Frame ${result.frameId}: ${error}`];
    if (value?.__barescriptSuccess !== true) {
      return [`Frame ${result.frameId}: Script did not report completion; check its syntax and the page console.`];
    }
    return [];
  });
  if (errors.length > 0) {
    throw new Error(errors.join('\n'));
  }
}
