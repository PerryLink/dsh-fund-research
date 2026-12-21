/**
 * Author-facing schema for the `fund_portfolio` canonical value.
 * @module dsh-fund-research/tools/portfolio-schema
 */
/** Canonical output schema for `fund_portfolio`. */
export declare const FUND_PORTFOLIO_SCHEMA: {
    readonly type: "object";
    readonly properties: {
        readonly kind: {
            readonly type: "string";
            readonly const: "portfolio";
            readonly required: true;
        };
        readonly version: {
            readonly type: "string";
            readonly required: true;
        };
        readonly reportPath: {
            readonly type: "string";
            readonly required: true;
        };
        readonly dataPath: {
            readonly type: "string";
            readonly required: true;
        };
        readonly manifestPath: {
            readonly type: "string";
            readonly required: true;
        };
        readonly reportSha256: {
            readonly type: "string";
            readonly required: true;
        };
        readonly dataSha256: {
            readonly type: "string";
            readonly required: true;
        };
        readonly manifestSha256: {
            readonly type: "string";
            readonly required: true;
        };
        readonly commonEndDate: {
            readonly type: "string";
            readonly required: true;
        };
        readonly windowKey: {
            readonly type: "string";
            readonly enum: readonly ["1y", "3y", "all"];
            readonly required: true;
        };
        readonly windowLabel: {
            readonly type: "string";
            readonly required: true;
        };
        readonly asOfDate: {
            readonly oneOf: readonly [{
                readonly type: "string";
            }, {
                readonly type: "null";
            }];
            readonly required: true;
        };
        readonly funds: {
            readonly type: "array";
            readonly items: {
                readonly type: "object";
                readonly properties: {
                    readonly code: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly name: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly weight: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly snapshotPath: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly snapshotSha256: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly live: {
                        readonly type: "boolean";
                        readonly required: true;
                    };
                    readonly gaps: {
                        readonly type: "array";
                        readonly items: {
                            readonly type: "string";
                        };
                        readonly required: true;
                    };
                    readonly headline: {
                        readonly required: true;
                        readonly type: "object";
                        readonly properties: {
                            readonly code: {
                                readonly type: "string";
                                readonly required: true;
                            };
                            readonly name: {
                                readonly type: "string";
                                readonly required: true;
                            };
                            readonly asOfDate: {
                                readonly required: true;
                                readonly oneOf: readonly [{
                                    readonly type: "string";
                                }, {
                                    readonly type: "null";
                                }];
                            };
                            readonly latestNav: {
                                readonly type: "number";
                                readonly required: true;
                            };
                            readonly latestDate: {
                                readonly type: "string";
                                readonly required: true;
                            };
                            readonly windows: {
                                readonly type: "array";
                                readonly items: {
                                    readonly type: "object";
                                    readonly properties: {
                                        readonly label: {
                                            readonly type: "string";
                                            readonly required: true;
                                        };
                                        readonly periodReturnPct: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                        readonly annualizedReturnPct: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                        readonly volatilityPct: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                        readonly maxDrawdownPct: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                        readonly sharpe: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                    };
                                    readonly additionalProperties: false;
                                };
                                readonly required: true;
                            };
                            readonly holdings: {
                                readonly oneOf: readonly [{
                                    readonly type: "object";
                                    readonly properties: {
                                        readonly top3Pct: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                        readonly top10Pct: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                        readonly hhi: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                        readonly top: {
                                            readonly type: "array";
                                            readonly items: {
                                                readonly type: "object";
                                                readonly properties: {
                                                    readonly code: {
                                                        readonly type: "string";
                                                        readonly required: true;
                                                    };
                                                    readonly name: {
                                                        readonly type: "string";
                                                        readonly required: true;
                                                    };
                                                    readonly navPct: {
                                                        readonly type: "number";
                                                        readonly required: true;
                                                    };
                                                };
                                                readonly additionalProperties: false;
                                            };
                                            readonly required: true;
                                        };
                                    };
                                    readonly additionalProperties: false;
                                }, {
                                    readonly type: "null";
                                }];
                                readonly required: true;
                            };
                            readonly style: {
                                readonly oneOf: readonly [{
                                    readonly type: "object";
                                    readonly properties: {
                                        readonly sizeDistribution: {
                                            readonly type: "array";
                                            readonly items: {
                                                readonly type: "object";
                                                readonly properties: {
                                                    readonly label: {
                                                        readonly type: "string";
                                                        readonly required: true;
                                                    };
                                                    readonly pct: {
                                                        readonly type: "number";
                                                        readonly required: true;
                                                    };
                                                };
                                                readonly additionalProperties: false;
                                            };
                                            readonly required: true;
                                        };
                                        readonly valueDistribution: {
                                            readonly type: "array";
                                            readonly items: {
                                                readonly type: "object";
                                                readonly properties: {
                                                    readonly label: {
                                                        readonly type: "string";
                                                        readonly required: true;
                                                    };
                                                    readonly pct: {
                                                        readonly type: "number";
                                                        readonly required: true;
                                                    };
                                                };
                                                readonly additionalProperties: false;
                                            };
                                            readonly required: true;
                                        };
                                        readonly coverage: {
                                            readonly type: "string";
                                            readonly required: true;
                                        };
                                    };
                                    readonly additionalProperties: false;
                                }, {
                                    readonly type: "null";
                                }];
                                readonly required: true;
                            };
                            readonly manager: {
                                readonly required: true;
                                readonly type: "object";
                                readonly properties: {
                                    readonly name: {
                                        readonly type: "string";
                                        readonly required: true;
                                    };
                                    readonly tenureStart: {
                                        readonly required: true;
                                        readonly oneOf: readonly [{
                                            readonly type: "string";
                                        }, {
                                            readonly type: "null";
                                        }];
                                    };
                                    readonly tenureReturnPct: {
                                        readonly required: true;
                                        readonly oneOf: readonly [{
                                            readonly type: "number";
                                        }, {
                                            readonly type: "null";
                                        }];
                                    };
                                    readonly managedFundCount: {
                                        readonly required: true;
                                        readonly oneOf: readonly [{
                                            readonly type: "integer";
                                        }, {
                                            readonly type: "null";
                                        }];
                                    };
                                    readonly beatPeerCount: {
                                        readonly required: true;
                                        readonly oneOf: readonly [{
                                            readonly type: "integer";
                                        }, {
                                            readonly type: "null";
                                        }];
                                    };
                                };
                                readonly additionalProperties: false;
                            };
                            readonly benchmark: {
                                readonly type: "array";
                                readonly items: {
                                    readonly type: "object";
                                    readonly properties: {
                                        readonly label: {
                                            readonly type: "string";
                                            readonly required: true;
                                        };
                                        readonly valuePct: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                        readonly fundPct: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                        readonly excessPct: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                    };
                                    readonly additionalProperties: false;
                                };
                                readonly required: true;
                            };
                            readonly latestScaleYi: {
                                readonly required: true;
                                readonly oneOf: readonly [{
                                    readonly type: "number";
                                }, {
                                    readonly type: "null";
                                }];
                            };
                            readonly assetAllocation: {
                                readonly oneOf: readonly [{
                                    readonly type: "object";
                                    readonly properties: {
                                        readonly date: {
                                            readonly type: "string";
                                            readonly required: true;
                                        };
                                        readonly stockPct: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                        readonly bondPct: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                        readonly cashPct: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                    };
                                    readonly additionalProperties: false;
                                }, {
                                    readonly type: "null";
                                }];
                                readonly required: true;
                            };
                            readonly sparkline: {
                                readonly type: "array";
                                readonly items: {
                                    readonly type: "object";
                                    readonly properties: {
                                        readonly t: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                        readonly nav: {
                                            readonly type: "number";
                                            readonly required: true;
                                        };
                                    };
                                    readonly additionalProperties: false;
                                };
                                readonly required: true;
                            };
                        };
                        readonly additionalProperties: false;
                    };
                    readonly window: {
                        readonly oneOf: readonly [{
                            readonly type: "object";
                            readonly properties: {
                                readonly label: {
                                    readonly type: "string";
                                    readonly required: true;
                                };
                                readonly start: {
                                    readonly type: "string";
                                    readonly required: true;
                                };
                                readonly end: {
                                    readonly type: "string";
                                    readonly required: true;
                                };
                                readonly days: {
                                    readonly type: "integer";
                                    readonly required: true;
                                };
                                readonly periodReturnPct: {
                                    readonly type: "number";
                                    readonly required: true;
                                };
                                readonly annualizedReturnPct: {
                                    readonly type: "number";
                                    readonly required: true;
                                };
                                readonly volatilityPct: {
                                    readonly type: "number";
                                    readonly required: true;
                                };
                                readonly maxDrawdownPct: {
                                    readonly type: "number";
                                    readonly required: true;
                                };
                                readonly sharpe: {
                                    readonly type: "number";
                                    readonly required: true;
                                };
                            };
                            readonly additionalProperties: false;
                        }, {
                            readonly type: "null";
                        }];
                        readonly required: true;
                    };
                };
                readonly additionalProperties: false;
            };
            readonly required: true;
        };
        readonly portfolioWindow: {
            readonly oneOf: readonly [{
                readonly type: "object";
                readonly properties: {
                    readonly label: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly start: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly end: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly days: {
                        readonly type: "integer";
                        readonly required: true;
                    };
                    readonly periodReturnPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly annualizedReturnPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly volatilityPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly maxDrawdownPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly sharpe: {
                        readonly type: "number";
                        readonly required: true;
                    };
                };
                readonly additionalProperties: false;
            }, {
                readonly type: "null";
            }];
            readonly required: true;
        };
        readonly exposures: {
            readonly type: "array";
            readonly items: {
                readonly type: "object";
                readonly properties: {
                    readonly code: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly name: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly weightedNavPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly funds: {
                        readonly type: "array";
                        readonly items: {
                            readonly type: "object";
                            readonly properties: {
                                readonly code: {
                                    readonly type: "string";
                                    readonly required: true;
                                };
                                readonly weight: {
                                    readonly type: "number";
                                    readonly required: true;
                                };
                                readonly navPct: {
                                    readonly type: "number";
                                    readonly required: true;
                                };
                            };
                            readonly additionalProperties: false;
                        };
                        readonly required: true;
                    };
                };
                readonly additionalProperties: false;
            };
            readonly required: true;
        };
        readonly gaps: {
            readonly type: "array";
            readonly items: {
                readonly type: "string";
            };
            readonly required: true;
        };
    };
    readonly additionalProperties: false;
};
//# sourceMappingURL=portfolio-schema.d.ts.map