{
  description = "Bilskirnir checks and Qt tooling (qs comes from the system)";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";

  outputs =
    { nixpkgs, ... }:
    let
      pkgs = nixpkgs.legacyPackages.x86_64-linux;

      # Node's type declarations for the TypeScript tests and scripts; nixpkgs
      # does not package them. Versions match the devShell's Node 24.
      npmTarball =
        name: version: hash:
        pkgs.fetchurl {
          url = "https://registry.npmjs.org/${name}/-/${baseNameOf name}-${version}.tgz";
          inherit hash;
        };
      nodeTypes = pkgs.runCommand "bilskirnir-node-types" { } ''
        mkdir -p $out/node_modules/@types/node $out/node_modules/undici-types
        tar -xzf ${npmTarball "@types/node" "24.19.4" "sha512-s04odlR3ksJrLu7QLi+pddkWLD0RmSbcP9KuWn2/ozQKAp/YgwBC/6x9kJj8yAzZnGPfxePm7zm7nysVPCRagw=="} \
          -C $out/node_modules/@types/node --strip-components=1
        tar -xzf ${npmTarball "undici-types" "7.24.6" "sha512-WRNW+sJgj5OBN4/0JpHFqtqzhpbnV0GuB+OozA9gCL7a993SmU+1JBZCzLNxYsbMfIeDL+lTsphD5jN5N+n0zg=="} \
          -C $out/node_modules/undici-types --strip-components=1
      '';
    in
    {
      # For make test-hyprland; separate, so the default shell stays small.
      devShells.x86_64-linux.hyprland = pkgs.mkShell {
        packages = with pkgs; [
          bubblewrap
          foot
          grim
          hyprland
          jq
          labwc
          wtype
        ];
      };

      devShells.x86_64-linux.default = pkgs.mkShell {
        packages = with pkgs; [
          biome
          gnumake
          nodejs
          qt6.qtdeclarative
          shellcheck
          shfmt
          typescript
        ];

        # Keep static import metadata matched to the Qt tools, without replacing system qs.
        BILSKIRNIR_QML_IMPORT_PATH = pkgs.lib.makeSearchPath "lib/qt-6/qml" [
          pkgs.qt6.qtdeclarative
          pkgs.quickshell
        ];

        # tsc and editors find types in ./node_modules; the link is gitignored.
        # Only touch it in this checkout, and never replace a real directory.
        shellHook = ''
          if grep -qs '^  description = "Bilskirnir' flake.nix && { [ ! -e node_modules ] || [ -L node_modules ]; }; then
            ln -sfn ${nodeTypes}/node_modules node_modules
          fi
        '';
      };
    };
}
