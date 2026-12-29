package com.thelakhata.app;

import android.app.Activity;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.ClearTokenRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.CommonStatusCodes;
import com.google.android.gms.common.api.Scope;
import java.util.Arrays;

/**
 * Optional Google Drive backup sign-in.
 * Asks Google for an OAuth access token for the backup file the app creates in the user's Drive
 * (drive.file) and the basic profile (name, email). No client ID or secret is stored in the app:
 * Google matches the Android OAuth client by package name and signing certificate.
 * The token stays in memory in the web layer and is never saved on the phone.
 * With "silent": true, Google returns a token only if access was already granted. The app never
 * opens a sign-in screen in silent mode.
 */
@CapacitorPlugin(name = "GoogleDrive")
public class GoogleDrivePlugin extends Plugin {

    private ActivityResultLauncher<IntentSenderRequest> consentLauncher;
    private PluginCall pendingCall;

    @Override
    public void load() {
        consentLauncher = getBridge().registerForActivityResult(
            new ActivityResultContracts.StartIntentSenderForResult(),
            result -> {
                PluginCall call = pendingCall;
                pendingCall = null;
                if (call == null) return;
                if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
                    resolveCancelled(call);
                    return;
                }
                try {
                    AuthorizationResult auth = Identity.getAuthorizationClient(getActivity())
                        .getAuthorizationResultFromIntent(result.getData());
                    if (auth != null && auth.getAccessToken() != null && !auth.getAccessToken().isEmpty()) {
                        JSObject ret = new JSObject();
                        ret.put("accessToken", auth.getAccessToken());
                        call.resolve(ret);
                    } else {
                        resolveCancelled(call);
                    }
                } catch (ApiException e) {
                    if (e.getStatusCode() == CommonStatusCodes.CANCELED) {
                        resolveCancelled(call);
                    } else {
                        call.reject("Google sign-in failed: " + (e.getMessage() != null ? e.getMessage() : "unknown error"), e);
                    }
                }
            }
        );
    }

    private void resolveCancelled(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("cancelled", true);
        call.resolve(ret);
    }

    /** Remove one access token from the Google Play Services token cache (used when a cached token is no longer valid). */
    @PluginMethod
    public void clearToken(PluginCall call) {
        String token = call.getString("token");
        if (token == null || token.isEmpty()) {
            call.resolve();
            return;
        }
        try {
            Identity.getAuthorizationClient(getActivity())
                .clearToken(ClearTokenRequest.builder().setToken(token).build())
                .addOnSuccessListener(v -> call.resolve())
                .addOnFailureListener(e -> call.reject(
                    "Google token clear failed: " + (e.getMessage() != null ? e.getMessage() : "unknown error"), e));
        } catch (Exception e) {
            call.reject("Google token clear failed: " + (e.getMessage() != null ? e.getMessage() : "unknown error"), e);
        }
    }

    @PluginMethod
    public void authorize(PluginCall call) {
        if (pendingCall != null) {
            call.reject("Google sign-in is already open.");
            return;
        }
        boolean silent = Boolean.TRUE.equals(call.getBoolean("silent", false));
        AuthorizationRequest request = AuthorizationRequest.builder()
            .setRequestedScopes(Arrays.asList(
                new Scope("https://www.googleapis.com/auth/drive.file"),
                new Scope("openid"),
                new Scope("email"),
                new Scope("profile")
            ))
            .build();
        Identity.getAuthorizationClient(getActivity())
            .authorize(request)
            .addOnSuccessListener(result -> {
                if (result.hasResolution()) {
                    if (silent) {
                        JSObject ret = new JSObject();
                        ret.put("needsSignIn", true);
                        call.resolve(ret);
                        return;
                    }
                    if (result.getPendingIntent() == null) {
                        call.reject("Google sign-in could not start.");
                        return;
                    }
                    pendingCall = call;
                    try {
                        consentLauncher.launch(new IntentSenderRequest.Builder(result.getPendingIntent().getIntentSender()).build());
                    } catch (Exception e) {
                        pendingCall = null;
                        call.reject("Could not open Google sign-in: " + (e.getMessage() != null ? e.getMessage() : "unknown error"), e);
                    }
                } else {
                    JSObject ret = new JSObject();
                    ret.put("accessToken", result.getAccessToken());
                    call.resolve(ret);
                }
            })
            .addOnFailureListener(e -> call.reject(
                "Google sign-in failed: " + (e.getMessage() != null ? e.getMessage() : "unknown error"), e));
    }
}
