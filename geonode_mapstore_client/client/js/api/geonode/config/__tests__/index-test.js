/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import MockAdapter from 'axios-mock-adapter';
import axios from '@mapstore/framework/libs/ajax';
import {
    getDefaultPluginsConfig
} from '@js/api/geonode/config';

const PLUGINS_CONFIG = {
    plugins: [
        {
            name: 'GeoProcessing',
            defaultConfig: {
                wpsUrl: '/geoserver/wps'
            }
        }
    ]
};

let mockAxios;
let originalGeoNodeConfig;

const setOverridePluginsConfig = (overridePluginsConfig) => {
    window.__GEONODE_CONFIG__ = { ...originalGeoNodeConfig, overridePluginsConfig };
};

describe('GeoNode config api', () => {
    beforeEach(done => {
        originalGeoNodeConfig = window.__GEONODE_CONFIG__;
        mockAxios = new MockAdapter(axios);
        setTimeout(done);
    });

    afterEach(done => {
        if (originalGeoNodeConfig === undefined) {
            delete window.__GEONODE_CONFIG__;
        } else {
            window.__GEONODE_CONFIG__ = originalGeoNodeConfig;
        }
        mockAxios.restore();
        setTimeout(done);
    });

    it('getDefaultPluginsConfig should apply overridePluginsConfig once and cache the result', (done) => {
        let hookCalls = 0;
        setOverridePluginsConfig((pluginsConfig, _) => {
            hookCalls++;
            return _.merge({}, pluginsConfig, {
                plugins: [
                    {
                        defaultConfig: {
                            wpsUrl: '/geoserver/my_workspace/wps'
                        }
                    }
                ]
            });
        });
        mockAxios.onGet(/\/client\/pluginsconfig/).reply(200, PLUGINS_CONFIG);
        getDefaultPluginsConfig()
            .then((pluginsConfig) => {
                expect(pluginsConfig.plugins[0].defaultConfig.wpsUrl).toBe('/geoserver/my_workspace/wps');
                return getDefaultPluginsConfig()
                    .then((cachedPluginsConfig) => {
                        expect(cachedPluginsConfig).toBe(pluginsConfig);
                        expect(hookCalls).toBe(1);
                        done();
                    });
            })
            .catch(done);
    });
});
