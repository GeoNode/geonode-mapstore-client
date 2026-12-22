The pluginsConfig.json is the catalog of plugins available in the context creator used to create and edit MapViewers.
Each plugin of the catalog can define a **defaultConfig**(see example below), which is the initial configuration of the plugin when it is enabled in a MapViewer.

A global function called *overridePluginsConfig* are exposed that allows to change the plugins default values, in a geonode-project without replacing the whole pluginsConfig.json file.

The configuration received by this function is the response of the `/client/pluginsconfig` endpoint, then content of `pluginsConfig.json` plus the active map extensions.

These are the steps to setup the pluginsConfig override:

- create a new directory named `geonode-mapstore-client` inside the `geonode-project/project-name/templates/` directory

- create a new html template named `_geonode_config.html` inside the `geonode-project/project-name/templates/geonode-mapstore-client/ `directory

```
geonode-project/
|-- ...
|-- project-name/
|    |-- ...
|    +-- templates/
|         |-- ...
|         +-- geonode-mapstore-client/
|              +-- _geonode_config.html
|-- ...
```

- add the following block extension in the `_geonode_config.html` template

```html
<!-- _geonode_config.html file in the my_geonode project -->
{% extends 'geonode-mapstore-client/_geonode_config.html' %}
{% block override_plugins_config %}
<script>
    window.__GEONODE_CONFIG__.overridePluginsConfig = function(pluginsConfig, _) {
        // this function must return always a valid plugins configuration json object
        return pluginsConfig;
    };
</script>
{% endblock %}
```

Now the `window.__GEONODE_CONFIG__.overridePluginsConfig` function can be used to override the plugins configuration.

Note: if the project already overrides `_geonode_config.html` (for example to use `overrideLocalConfig`), add the `override_plugins_config` block to the same template.

## How to use the overridePluginsConfig function

The function receives two arguments:

- `pluginsConfig`: the plugins configuration, an object with a `plugins` array
- `_`: a subset of lodash with the following functions: `mergeWith`, `merge`, `isArray`, `isString`, `isObject`, `castArray`, `get` (the same passed to `overrideLocalConfig`)

It must return the plugins configuration:

- if it returns a falsy value (`undefined`, `null`, ...) the original `pluginsConfig` object is used, including any change already applied to it in place
- if it throws an error the original `pluginsConfig` object is used and the error is logged in the browser console

### Change the default configuration of a plugin

Example: change the default Geoserver WPS url of the GeoProcessing plugin

```html
<!-- _geonode_config.html file in the custom_geonode project -->
{% extends 'geonode-mapstore-client/_geonode_config.html' %}
{% block override_plugins_config %}
<script>
    window.__GEONODE_CONFIG__.overridePluginsConfig = function(pluginsConfig, _) {
        pluginsConfig.plugins.forEach(function(plugin) {
            if (plugin.name === 'GeoProcessing') {
                plugin.defaultConfig = _.merge({}, plugin.defaultConfig, {
                    wpsUrl: '/geoserver/other_workspace/wps'
                });
            }
        });
        return pluginsConfig;
    };
</script>
{% endblock %}
```

The names and the default configurations of the available plugins can be found in the `geonode_mapstore_client/static/mapstore/configs/pluginsConfig.json`.

## Effects to keep in mind

1. Removing mandatory plugins (e.g. **Map**) breaks the context creator.
2. The override is applied only in the client, the configuration shown in the context creator is different from `pluginsConfig.json` remember to check the template override when debugging.
3. `defaultConfig` sets the configuration of a plugin only when the plugin is enabled in the context creator. The configuration of the plugins of each MapViewer can still be changed from the context creator and saved in the MapViewer configuration.
4. **Absolute urls to other hosts change the origin of the requests.** They may cause CORS issues and the requests do not include the user session or token. Relative paths such as `/geoserver/wps` are requested to the same domain of GeoNode.