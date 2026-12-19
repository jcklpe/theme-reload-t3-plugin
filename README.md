# Theme Reload for T3 Code
Theme Reload is a T3 custom frontend plugin. It adds a **Reload from file** button to each imported theme in **Settings → Appearance**, so you can edit a theme's JSON in your own editor and see the change without removing and re-importing the theme. It uses the [MIT license](LICENSE).

## Use it
1. In **Settings → Appearance**, hover an imported theme and select the reload button beside **Edit theme**.
2. The first time, choose the theme's JSON file. T3 reads it and replaces the installed copy.
3. After that, one click reloads from the same file. The button's tooltip names the file. Option-click it to choose a different one.

The reloaded theme keeps its place in your library and stays selected. Each theme remembers its own file on this computer. Reloading needs the T3 Code desktop app, because only the desktop app can tell the page where a chosen file lives.

## Add the plugin to your frontend
Give your T3 agent this request from your custom frontend repository:

> Add https://github.com/jcklpe/theme-reload-t3-plugin.git as the Git submodule `plugins/theme-reload`. Run `bash plugins/theme-reload/apply.sh /path/to/t3-source` before compiling the matching T3 web frontend. Verify the build and record the submodule pin.

The plugin patches the theme settings screen and adds one file, `apps/web/src/themeFileReload.ts`. It can be used alongside other plugins.
