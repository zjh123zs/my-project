package cn.movemate.course;

import android.content.Intent;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Only compiled into the separate, opt-in usability build. */
public final class StudyActivity extends MainActivity {
    @Override protected void handleExtraMessage(String data) {
        if (data.startsWith("TEST_CSV:")) exportTestCsv(data.substring("TEST_CSV:".length()));
    }

    private static final int EXPORT_TEST_CSV = 501;
    private String pendingCsv;

    private void exportTestCsv(String csv) {
        if (pendingCsv != null) { postBridge("TEST_EXPORT_BUSY"); return; }
        if (csv.length() > 2_000_000 || !csv.startsWith("session_id,seq,elapsed_ms,")) {
            postBridge("TEST_EXPORT_ERROR");
            return;
        }
        pendingCsv = csv;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("text/csv");
        intent.putExtra(Intent.EXTRA_TITLE, "MoveMate-test-" + System.currentTimeMillis() + ".csv");
        try {
            startActivityForResult(intent, EXPORT_TEST_CSV);
        } catch (RuntimeException e) {
            pendingCsv = null;
            postBridge("TEST_EXPORT_ERROR");
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != EXPORT_TEST_CSV) return;
        String csv = pendingCsv;
        pendingCsv = null;
        if (resultCode != RESULT_OK || data == null || data.getData() == null) {
            postBridge("TEST_EXPORT_CANCEL");
            return;
        }
        if (csv == null) { postBridge("TEST_EXPORT_ERROR"); return; }
        try (OutputStream out = getContentResolver().openOutputStream(data.getData(), "wt")) {
            if (out == null) throw new java.io.IOException("No output stream");
            out.write(new byte[] {(byte)0xef, (byte)0xbb, (byte)0xbf});
            out.write(csv.getBytes(StandardCharsets.UTF_8));
            out.flush();
        } catch (Exception e) {
            postBridge("TEST_EXPORT_ERROR");
            return;
        }
        postBridge("TEST_EXPORT_OK");
    }
}
