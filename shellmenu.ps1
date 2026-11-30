# Shows the REAL Windows shell context menu (all shell extensions: WinRAR, Open with Code, Send to, ...) for the given paths.
# Input: env PE_PATHS = paths separated by newlines. Output: one JSON line {"ok":true,"verb":"...","invoked":true|false}
$ErrorActionPreference = 'Stop'
$src = @'
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;

[StructLayout(LayoutKind.Sequential)]
public struct POINT { public int x; public int y; }

[StructLayout(LayoutKind.Sequential)]
public struct CMINVOKECOMMANDINFOEX {
    public int cbSize; public int fMask; public IntPtr hwnd; public IntPtr lpVerb;
    [MarshalAs(UnmanagedType.LPStr)] public string lpParameters;
    [MarshalAs(UnmanagedType.LPStr)] public string lpDirectory;
    public int nShow; public int dwHotKey; public IntPtr hIcon;
    [MarshalAs(UnmanagedType.LPStr)] public string lpTitle;
    public IntPtr lpVerbW;
    [MarshalAs(UnmanagedType.LPWStr)] public string lpParametersW;
    [MarshalAs(UnmanagedType.LPWStr)] public string lpDirectoryW;
    [MarshalAs(UnmanagedType.LPWStr)] public string lpTitleW;
    public POINT ptInvoke;
}

[ComImport, Guid("000214E6-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IShellFolder {
    [PreserveSig] int ParseDisplayName(IntPtr hwnd, IntPtr pbc, [MarshalAs(UnmanagedType.LPWStr)] string pszDisplayName, out uint pchEaten, out IntPtr ppidl, ref uint pdwAttributes);
    [PreserveSig] int EnumObjects(IntPtr hwnd, int grfFlags, out IntPtr ppenumIDList);
    [PreserveSig] int BindToObject(IntPtr pidl, IntPtr pbc, ref Guid riid, out IntPtr ppv);
    [PreserveSig] int BindToStorage(IntPtr pidl, IntPtr pbc, ref Guid riid, out IntPtr ppv);
    [PreserveSig] int CompareIDs(IntPtr lParam, IntPtr pidl1, IntPtr pidl2);
    [PreserveSig] int CreateViewObject(IntPtr hwndOwner, ref Guid riid, out IntPtr ppv);
    [PreserveSig] int GetAttributesOf(uint cidl, [MarshalAs(UnmanagedType.LPArray, SizeParamIndex = 0)] IntPtr[] apidl, ref uint rgfInOut);
    [PreserveSig] int GetUIObjectOf(IntPtr hwndOwner, uint cidl, [MarshalAs(UnmanagedType.LPArray, SizeParamIndex = 1)] IntPtr[] apidl, ref Guid riid, IntPtr rgfReserved, out IntPtr ppv);
    [PreserveSig] int GetDisplayNameOf(IntPtr pidl, uint uFlags, IntPtr pName);
    [PreserveSig] int SetNameOf(IntPtr hwnd, IntPtr pidl, [MarshalAs(UnmanagedType.LPWStr)] string pszName, uint uFlags, out IntPtr ppidlOut);
}

[ComImport, Guid("000214E4-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IContextMenu {
    [PreserveSig] int QueryContextMenu(IntPtr hmenu, uint indexMenu, uint idCmdFirst, uint idCmdLast, uint uFlags);
    [PreserveSig] int InvokeCommand(ref CMINVOKECOMMANDINFOEX pici);
    [PreserveSig] int GetCommandString(UIntPtr idCmd, uint uType, IntPtr pReserved, [MarshalAs(UnmanagedType.LPStr)] StringBuilder pszName, uint cchMax);
}

[ComImport, Guid("000214F4-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IContextMenu2 {
    [PreserveSig] int QueryContextMenu(IntPtr hmenu, uint indexMenu, uint idCmdFirst, uint idCmdLast, uint uFlags);
    [PreserveSig] int InvokeCommand(ref CMINVOKECOMMANDINFOEX pici);
    [PreserveSig] int GetCommandString(UIntPtr idCmd, uint uType, IntPtr pReserved, [MarshalAs(UnmanagedType.LPStr)] StringBuilder pszName, uint cchMax);
    [PreserveSig] int HandleMenuMsg(uint uMsg, IntPtr wParam, IntPtr lParam);
}

[ComImport, Guid("BCFCE0A0-EC17-11D0-8D10-00A0C90F2719"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IContextMenu3 {
    [PreserveSig] int QueryContextMenu(IntPtr hmenu, uint indexMenu, uint idCmdFirst, uint idCmdLast, uint uFlags);
    [PreserveSig] int InvokeCommand(ref CMINVOKECOMMANDINFOEX pici);
    [PreserveSig] int GetCommandString(UIntPtr idCmd, uint uType, IntPtr pReserved, [MarshalAs(UnmanagedType.LPStr)] StringBuilder pszName, uint cchMax);
    [PreserveSig] int HandleMenuMsg(uint uMsg, IntPtr wParam, IntPtr lParam);
    [PreserveSig] int HandleMenuMsg2(uint uMsg, IntPtr wParam, IntPtr lParam, out IntPtr plResult);
}

// Hidden owner window: forwards owner-draw / sub-menu messages so "Send to", icons, etc. work
public class MenuWnd : NativeWindow {
    public IContextMenu2 Cm2;
    public IContextMenu3 Cm3;
    protected override void WndProc(ref Message m) {
        int msg = m.Msg;
        if (msg == 0x117 || msg == 0x2B || msg == 0x2C || msg == 0x120) { // INITMENUPOPUP, DRAWITEM, MEASUREITEM, MENUCHAR
            IntPtr res = IntPtr.Zero;
            if (Cm3 != null) {
                if (Cm3.HandleMenuMsg2((uint)msg, m.WParam, m.LParam, out res) == 0) { m.Result = res; return; }
            } else if (Cm2 != null && msg != 0x120) {
                if (Cm2.HandleMenuMsg((uint)msg, m.WParam, m.LParam) == 0) { m.Result = IntPtr.Zero; return; }
            }
        }
        base.WndProc(ref m);
    }
}

public static class ShellMenuHost {
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHParseDisplayName(string pszName, IntPtr pbc, out IntPtr ppidl, uint sfgaoIn, out uint psfgaoOut);
    [DllImport("shell32.dll")] static extern int SHBindToParent(IntPtr pidl, ref Guid riid, out IntPtr ppv, out IntPtr ppidlLast);
    [DllImport("user32.dll")] static extern IntPtr CreatePopupMenu();
    [DllImport("user32.dll")] static extern bool DestroyMenu(IntPtr h);
    [DllImport("user32.dll")] static extern uint TrackPopupMenuEx(IntPtr hmenu, uint fuFlags, int x, int y, IntPtr hwnd, IntPtr lptpm);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT pt);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr hwnd, uint msg, IntPtr w, IntPtr l);
    [DllImport("shell32.dll")] static extern int SHGetDesktopFolder(out IntPtr ppshf);
    [DllImport("ole32.dll")] static extern void CoTaskMemFree(IntPtr p);

    public static string Show(string[] paths) {
        try { SetProcessDPIAware(); } catch (Exception) { }
        IntPtr[] abs = new IntPtr[paths.Length];
        IntPtr[] kids = new IntPtr[paths.Length];
        IShellFolder parent = null;
        Guid iidFolder = new Guid("000214E6-0000-0000-C000-000000000046");
        for (int i = 0; i < paths.Length; i++) {
            uint attrs;
            int hr = SHParseDisplayName(paths[i], IntPtr.Zero, out abs[i], 0, out attrs);
            if (hr != 0) throw new Exception("SHParseDisplayName failed: 0x" + hr.ToString("X"));
            IntPtr pf; IntPtr last;
            hr = SHBindToParent(abs[i], ref iidFolder, out pf, out last);
            if (hr != 0) throw new Exception("SHBindToParent failed: 0x" + hr.ToString("X"));
            kids[i] = last;
            if (i == 0) parent = (IShellFolder)Marshal.GetObjectForIUnknown(pf);
            Marshal.Release(pf);
        }

        MenuWnd wnd = new MenuWnd();
        CreateParams cp = new CreateParams();
        cp.Caption = "MySpaceMenu";
        cp.Style = unchecked((int)0x80000000); // WS_POPUP
        cp.ExStyle = 0x80;                      // WS_EX_TOOLWINDOW
        wnd.CreateHandle(cp);

        IntPtr ppv; Guid iidCM = new Guid("000214E4-0000-0000-C000-000000000046");
        int hr2 = parent.GetUIObjectOf(wnd.Handle, (uint)kids.Length, kids, ref iidCM, IntPtr.Zero, out ppv);
        if (hr2 != 0) { // e.g. items from different folders: ask the desktop folder using full (absolute) item ids instead
            IntPtr pd; int hd = SHGetDesktopFolder(out pd);
            if (hd == 0) {
                parent = (IShellFolder)Marshal.GetObjectForIUnknown(pd); Marshal.Release(pd);
                hr2 = parent.GetUIObjectOf(wnd.Handle, (uint)abs.Length, abs, ref iidCM, IntPtr.Zero, out ppv);
            }
        }
        if (hr2 != 0) throw new Exception("GetUIObjectOf failed (" + paths.Length + " items): 0x" + hr2.ToString("X"));
        object cmObj = Marshal.GetObjectForIUnknown(ppv);
        IContextMenu cm = (IContextMenu)cmObj;
        wnd.Cm2 = cmObj as IContextMenu2;
        wnd.Cm3 = cmObj as IContextMenu3;

        IntPtr hMenu = CreatePopupMenu();
        cm.QueryContextMenu(hMenu, 0, 1, 0x7FFF, 0x10); // CMF_CANRENAME

        POINT pt; GetCursorPos(out pt);
        keybd_event(0x12, 0, 0, UIntPtr.Zero); keybd_event(0x12, 0, 2, UIntPtr.Zero); // unlock SetForegroundWindow
        SetForegroundWindow(wnd.Handle);
        uint cmd = TrackPopupMenuEx(hMenu, 0x100 | 0x2, pt.x, pt.y, wnd.Handle, IntPtr.Zero); // TPM_RETURNCMD | TPM_RIGHTBUTTON
        PostMessage(wnd.Handle, 0, IntPtr.Zero, IntPtr.Zero);

        string verb = ""; bool invoked = false;
        if (cmd >= 1) {
            long offset = (long)cmd - 1;
            StringBuilder sb = new StringBuilder(128);
            try { cm.GetCommandString(new UIntPtr((ulong)offset), 0x0, IntPtr.Zero, sb, 128); } catch (Exception) { }
            verb = sb.ToString();
            string v = verb.ToLowerInvariant();
            // These are handled by My Space itself so the planets update; everything else runs natively.
            if (v != "cut" && v != "copy" && v != "delete" && v != "rename" && v != "properties") {
                CMINVOKECOMMANDINFOEX ici = new CMINVOKECOMMANDINFOEX();
                ici.cbSize = Marshal.SizeOf(typeof(CMINVOKECOMMANDINFOEX));
                ici.fMask = 0x4000 | 0x20000000; // CMIC_MASK_UNICODE | CMIC_MASK_PTINVOKE
                ici.hwnd = wnd.Handle;
                ici.lpVerb = new IntPtr(offset);
                ici.lpVerbW = new IntPtr(offset);
                ici.nShow = 1;
                ici.ptInvoke.x = pt.x; ici.ptInvoke.y = pt.y;
                cm.InvokeCommand(ref ici);
                invoked = true;
                System.Threading.Thread.Sleep(1500); // let async handlers (Send to, WinRAR...) finish
            }
        }

        DestroyMenu(hMenu);
        for (int i = 0; i < abs.Length; i++) CoTaskMemFree(abs[i]);
        wnd.DestroyHandle();
        return "{\"ok\":true,\"verb\":\"" + verb.Replace("\\", "\\\\").Replace("\"", "\\\"") + "\",\"invoked\":" + (invoked ? "true" : "false") + "}";
    }
}
'@
Add-Type -TypeDefinition $src -ReferencedAssemblies System.Windows.Forms
# one path per line (ConvertFrom-Json in Windows PowerShell 5.1 hands a JSON array over as ONE joined string, which broke multi-selection)
$paths = [string[]]@($env:PE_PATHS -split "`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ })
try { [Console]::Out.WriteLine([ShellMenuHost]::Show([string[]]$paths)) }
catch { $m = $_.Exception.Message -replace '[\r\n]+', ' ' -replace '\\', '/' -replace '"', "'"; [Console]::Out.WriteLine('{"ok":false,"error":"' + $m + '"}') }
