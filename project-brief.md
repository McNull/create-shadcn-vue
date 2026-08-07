# script to create a new shadcn-vue project

To initialize a new vue project using shadcn-vue takes quite some steps. 
I would like a script that performs these action in quick succession. 

The steps that are to be performed are documented in the official shadcn-vue documentation:
https://www.shadcn-vue.com/docs/installation/vite

The script should create the project using the following steps:

1. Create vue project
2. Add tailwindcss and include css
3. Update typescript config:
   * tsconfig.json
   * tsconfig.app.json
   See documentation from shadcn-vue for details.
4. Update vite config:
   * vite.config.ts
   See documentation from shadcn-vue for details.
5. Init shadcn-vue:
   * `pnpm dlx shadcn-vue@latest init`

I want the script to be execute like `pnpm create shadcn-vue@latest <project-name> [args]` or with any other packagemanager (npm, bun, ...)
If the shadcn-vue name is not possible (because it is in use; find this out in the first step); try shadcn-vue-project.
We need to setup a proper git/npm for this.


## Usage

The script should have the following usage:

```
pnpm create shadcn-vue@latest [options] <project-name>

Options:
  --help/-h
    Show this help message and exit
  --default
    Combines all defaults for vue, tailwindcss, shadcn-vue and vitest.

vue options:
  Any options with prefix --vue- will be passed to the vue project creation. 
  Type --vue-help to see the available options.

shadvn-vue options:
  Any options with prefix --shadcn- will be passed to the shadcn-vue init command. 
  Type --shadcn-help to see the available options.
  
```

If an argument is missing or incorrect it should show the usage.


## vue project creation

The first step is to create a new vue project using `pnpm create vue`. 
The script should check if `pnpm` is installed and if not, it should prompt the user to install it.

The options for `pnpm create vue` are:

```
pnpm create vue --help
Usage: create-vue [FEATURE_FLAGS...] [OPTIONS...] [DIRECTORY]

Create a new Vue.js project.
Runs in interactive mode if started without feature flags, or if DIRECTORY is missing or not a valid package name.

Options:
  --force
    Create the project even if the directory is not empty.
  --bare
    Create a barebone project without example code.
  --help
    Display this help message.
  --version
    Display the version number of this CLI.

Available feature flags:
  --default
    Create a project with the default configuration without any additional features.
  --ts, --typescript
    Add TypeScript support.
  --jsx
    Add JSX support.
  --router, --vue-router
    Add Vue Router for SPA development.
  --pinia
    Add Pinia for state management.
  --vitest
    Add Vitest for unit testing.
  --cypress
    Add Cypress for end-to-end testing.
    If used without --vitest, it will also add Cypress Component Testing.
  --playwright
    Add Playwright for end-to-end testing.
  --eslint
    Add ESLint for code quality.
  --prettier
    Add Prettier for code formatting.
  --oxfmt
    Add Oxfmt for code formatting.
```

## shadcn-vue init


The options for `pnpm dlx shadcn-vue@latest init` are:

```
$ pnpm dlx shadcn-vue@latest init --help
Usage: shadcn-vue init|create [options] [components...]

initialize your project and install dependencies

Arguments:
  components                     names, url or local path to component

Options:
  -p, --preset [preset]          use a preset configuration, preset code, or URL. (vega, nova, maia, lyra, mira, luma, sera)
  -t, --template <template>      the template to use. (nuxt, vite, astro, laravel)
  --base <base>                  the component library base to use. (reka)
  --style <style>                the visual style to use. (vega, nova, maia, lyra, mira)
  --icon-library <icon-library>  the icon library to use. (lucide, tabler, hugeicons, phosphor, remixicon)
  --font <font>                  the font to use. (inter, figtree, jetbrains-mono, geist, geist-mono)
  -b, --base-color <base-color>  the base color to use. (neutral, gray, zinc, stone, slate)
  -y, --yes                      skip confirmation prompt. (default: true)
  -d, --defaults,                use default configuration. (default: false)
  -f, --force                    force overwrite of existing configuration. (default: false)
  -c, --cwd <cwd>                the working directory. defaults to the current directory. (default: "/home/null/src/tmp")
  -s, --silent                   mute output. (default: false)
  --src-dir                      use the src directory when creating a new project. (default: false)
  --no-src-dir                   do not use the src directory when creating a new project.
  --css-variables                use css variables for theming. (default: true)
  --no-css-variables             do not use css variables for theming.
  --no-base-style                do not install the base shadcn style.
  -n, --name <name>              the name for the new project.
  --reinstall                    re-install existing UI components.
  --no-reinstall                 do not re-install existing UI components.
  --rtl                          enable RTL support.
  --no-rtl                       disable RTL support.
  --pointer                      enable pointer cursor for buttons.
  --no-pointer                   disable pointer cursor for buttons.
  -h, --help                     display help for command
```


## testing

Use vitest for testing this script. Use `./tmp/test` directory for test output if needed and ignore it from the git. Also make sure the test directory is wiped whenever tests are run.