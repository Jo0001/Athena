import {fetchJSON} from "./util";

/**
 * Detect how many builds a proxy is behind
 * @param type either plain or json
 * @param platform platform name
 * @param platformString the raw platform string
 * @returns {Promise<number>} number of builds behind, -1 for unknown platform either as plain text or in a json object
 */
async function proxyDifferenceRaw(type, platform, platformString) {
    platform = platform.toLowerCase();
    let tmp = platformString.split(":");
    let currentBuild = tmp[tmp.length - 1];
    if (platform === "bungeecord") {
        const behind = (await getBungeeBuild(platform)).tag_name.split("build/b")[1] - currentBuild;
        return type === "json" ? createJSONOutput(behind, true) : behind;
    } else if (platform === "waterfall") {
        let waterVersionJSON = await fetchJSON("https://fill.papermc.io/v3/projects/waterfall/versions/1.21/builds/latest");//get build directly
        const behind = waterVersionJSON.id - currentBuild;
        return type === "json" ? createJSONOutput(behind, true) : behind;
    } else if (platform === "velocity") {
        let veloVersion = platformString.split(" ");

        let veloBuild = await fetchJSON("https://fill.papermc.io/v3/projects/velocity/versions");
        const result = veloBuild.versions.find(
            item => item.version.id === veloVersion[0]
        );
        const version = result?.version;

        if (version.support.status === "UNSUPPORTED") {
            return type === "json" ? createJSONOutput(999, false) : 999;//outdated/unsupported
        }

        const builds = result?.builds.at(-1);

        currentBuild = platformString.split("-b")[1].replace(")", "");//legacy format
        currentBuild = isNaN(currentBuild) ? platformString.split("-b")[2].replace(")", "") : currentBuild;
        const behind = builds - currentBuild;
        return type === "json" ? createJSONOutput(behind, true) : behind;
    }
    return type === "json" ? createJSONOutput(-1, false, true) : -1;
}

export async function proxyDifference(type, platform, platformString) {
    return new Response(await proxyDifferenceRaw(type, platform, platformString), {
        status: 200,
        headers: {
            'Access-Control-Allow-Origin': '*',
            'Content-Type': (type === "json") ? "application/json" : "text/plain"
        }
    });

}

export async function proxyVersions() {
    let bungee = await getBungeeBuild("bungeecord");
    let waterVersionJSON = (await fetchJSON("https://fill.papermc.io/v3/projects/waterfall/versions")).versions[0];
    let veloVersionJSON = (await fetchJSON("https://fill.papermc.io/v3/projects/velocity/versions")).versions;
    let data = {
        "bungeecord": {"build": bungee.tag_name.split("build/b")[1]},
        "waterfall": {"build": waterVersionJSON.builds.at(-1), "version": waterVersionJSON.version.id},
        "velocity": veloVersionJSON.filter(e => e.version.support.status === "SUPPORTED").map(e => ({
            version: e.version.id,
            build: e.builds.at(-1)
        })),
    }
    return new Response(JSON.stringify(data), {
        headers: {
            'content-type': 'application/json;charset=UTF-8',
            'Access-Control-Allow-Origin': '*'
        }
    });

}

function createJSONOutput(builds, support, unknown = false) {
    return JSON.stringify({unknown: unknown, behind: builds > 0, buildsBehind: builds, supported: support})
}

async function getBungeeBuild() {
    return await fetchJSON("https://api.github.com/repos/SpigotMC/BungeeCord/releases/latest");
}
