import {fetchJSON} from "./util";

/**
 * Detect how many builds a proxy is behind
 * @param platform platform name
 * @param platformString the raw platform string
 * @returns {Promise<number>} number of builds behind, -1 for unknown platform
 */
async function proxyDifferenceRaw(platform, platformString) {
    platform = platform.toLowerCase();
    let tmp = platformString.split(":");
    let currentBuild = tmp[tmp.length - 1];
    if (platform === "bungeecord") {
        return (await getBungeeBuild(platform)).tag_name.split("build/b")[1] - currentBuild;
    } else if (platform === "waterfall") {
        let waterVersionJSON = await fetchJSON("https://fill.papermc.io/v3/projects/waterfall/versions/1.21/builds/latest");//get build directly
        return waterVersionJSON.id - currentBuild;
    } else if (platform === "velocity") {
        let veloVersion = platformString.split(" ");

        let veloBuild = await fetchJSON("https://fill.papermc.io/v3/projects/velocity/versions");
        const result = veloBuild.versions.find(
            item => item.version.id === veloVersion[0]
        );
        const version = result?.version;

        if (version.support.status === "UNSUPPORTED") {
            return 999;//outdated/unsupported
        }

        const builds = result?.builds.at(-1);

        currentBuild = platformString.split("-b")[1].replace(")", "");//legacy format
        currentBuild = isNaN(currentBuild) ? platformString.split("-b")[2].replace(")", "") : currentBuild;
        return builds - currentBuild;
    }
    return -1;
}

export async function proxyDifference(platform, platformString) {
    return new Response(await proxyDifferenceRaw(platform, platformString), {
        status: 200,
        headers: {'Access-Control-Allow-Origin': '*'}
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

async function getBungeeBuild() {
    return await fetchJSON("https://api.github.com/repos/SpigotMC/BungeeCord/releases/latest");
}
