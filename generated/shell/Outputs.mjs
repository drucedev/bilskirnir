// local.json is optional and untracked: {"outputs": ["DP-5"]}. An empty file
// or no list means every output.
export function configuredOutputs(text) {
    if (!text.trim())
        return null;
    const config = JSON.parse(text);
    if (config === null || typeof config !== "object" || Array.isArray(config))
        throw new Error("local.json: expected an object");
    const outputs = config.outputs;
    if (outputs === undefined)
        return null;
    if (!Array.isArray(outputs) || !outputs.every((name) => typeof name === "string"))
        throw new Error("local.json: outputs must be a list of output names");
    return outputs;
}
export function showsBar(screenName, outputs) {
    return outputs === null || outputs.includes(screenName);
}
