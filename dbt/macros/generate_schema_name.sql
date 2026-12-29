{# By default dbt would name the schema "staging_marts". This uses "marts" as written. #}
{% macro generate_schema_name(custom_schema_name, node) -%}
    {{ custom_schema_name or target.schema }}
{%- endmacro %}
