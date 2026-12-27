package cn.sanjiang.juntuan;

import android.content.*;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

public final class UpdateProvider extends ContentProvider {
    static final Uri URI = Uri.parse("content://cn.sanjiang.juntuan.update/update.apk");
    static final String MIME = "application/vnd.android.package-archive";
    static File apk(Context context) { return new File(context.getCacheDir(),"update.apk"); }
    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri uri) { return URI.equals(uri) ? MIME : null; }
    @Override public ParcelFileDescriptor openFile(Uri uri,String mode) throws FileNotFoundException {
        if (!URI.equals(uri) || !"r".equals(mode)) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(apk(getContext()),ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri uri,String[] projection,String selection,String[] args,String sort) {
        if (!URI.equals(uri)) throw new IllegalArgumentException();
        MatrixCursor result = new MatrixCursor(projection != null ? projection :
            new String[] { OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE });
        MatrixCursor.RowBuilder row = result.newRow();
        for (String column : result.getColumnNames()) {
            if (OpenableColumns.DISPLAY_NAME.equals(column)) row.add("update.apk");
            else if (OpenableColumns.SIZE.equals(column)) row.add(apk(getContext()).length());
            else row.add(null);
        }
        return result;
    }
    @Override public Uri insert(Uri uri,ContentValues values) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri,String s,String[] args) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri,ContentValues values,String s,String[] args) { throw new UnsupportedOperationException(); }
}
